<?php

namespace App\Http\Controllers;

use App\Models\AccessRequest;
use App\Models\Announcement;
use App\Models\AuditLog;
use App\Models\ExchangeRate;
use App\Models\JobRun;
use App\Models\ReferentialItem;
use App\Models\RoleAssignment;
use App\Models\User;
use App\Models\WorkflowDefinition;
use App\Support\Audit;
use App\Support\Totp;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('administration/index', [
            'users' => User::query()->with('assignments')->orderBy('name')->get(),
            'roles' => config('dgf.roles'),
            'requests' => AccessRequest::query()->latest()->get(),
            'referentials' => ReferentialItem::query()->orderBy('type')->orderBy('label')->get(),
            'types' => config('dgf.referential_types'),
            'rates' => ExchangeRate::query()->orderByDesc('effective_on')->get(),
            'announcement' => Announcement::query()->where('active', true)->latest()->first(),
            'jobs' => JobRun::query()->latest()->limit(10)->get(),
            'workflows' => WorkflowDefinition::query()->with('steps')->get(),
            'interfaces' => [
                ['name' => 'SIGOBE', 'status' => 'Non connecté'],
                ['name' => 'SIGOMAP', 'status' => 'Non connecté'],
                ['name' => 'Système de la dette', 'status' => 'Non connecté'],
                ['name' => 'LDAP / Active Directory', 'status' => 'Non connecté'],
                ['name' => 'SYGEPP', 'status' => 'Reprise non exécutée'],
            ],
            'canManage' => \App\Support\Access::for(request()->user())->allows('administration', 'M'),
        ]);
    }

    public function storeUser(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string'],
            'email' => ['required', 'email', 'unique:users,email'],
            'password' => ['required', Password::defaults()],
            'role_code' => ['required', 'string'],
            'scope_type' => ['required', 'in:global,project,donor,sector,ministry'],
            'scope_id' => ['nullable', 'integer'],
            'status' => ['required', 'in:active,suspended,disabled'],
        ]);
        $user = User::query()->create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'status' => $data['status'],
            'email_verified_at' => now(),
        ]);
        if (config("dgf.roles.{$data['role_code']}.two_factor")) {
            $user->update(['two_factor_secret' => Totp::secret()]);
        }
        $user->assignments()->create([
            'role_code' => $data['role_code'],
            'scope_type' => $data['scope_type'],
            'scope_id' => $data['scope_id'],
        ]);
        Audit::write('user.create', $user);

        return back();
    }

    public function updateUser(Request $request, User $user): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string'],
            'status' => ['required', 'in:active,suspended,disabled'],
        ]);
        $before = $user->only(['name', 'status']);
        $user->update($data);
        Audit::write('user.update', $user, $before, $data);

        return back();
    }

    public function assign(Request $request, User $user): RedirectResponse
    {
        $data = $request->validate([
            'role_code' => ['required', 'string'],
            'scope_type' => ['required', 'in:global,project,donor,sector,ministry'],
            'scope_id' => ['nullable', 'integer'],
            'starts_on' => ['nullable', 'date'],
            'ends_on' => ['nullable', 'date'],
            'delegated_by' => ['nullable', 'exists:users,id'],
        ]);
        $user->assignments()->create($data);
        Audit::write('user.assign', $user, null, $data);

        return back();
    }

    public function importUsers(Request $request): RedirectResponse
    {
        $request->validate(['file' => ['required', 'file', 'mimes:csv,txt']]);
        $handle = fopen($request->file('file')->getRealPath(), 'r');
        $header = fgetcsv($handle);
        $password = config('dgf.demo_password');
        while (($row = fgetcsv($handle)) !== false) {
            $record = array_combine($header, $row);
            $user = User::query()->firstOrCreate(
                ['email' => $record['email']],
                ['name' => $record['name'], 'password' => $password, 'status' => 'active', 'email_verified_at' => now()],
            );
            $user->assignments()->create([
                'role_code' => $record['role_code'],
                'scope_type' => $record['scope_type'] ?? 'global',
                'scope_id' => $record['scope_id'] ?: null,
            ]);
        }
        fclose($handle);
        Audit::write('user.import');

        return back();
    }

    public function rights(): StreamedResponse
    {
        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['utilisateur', 'email', 'role', 'perimetre', 'debut', 'fin']);
            RoleAssignment::query()->with('user')->each(function (RoleAssignment $assignment) use ($out) {
                fputcsv($out, [
                    $assignment->user->name,
                    $assignment->user->email,
                    $assignment->role_code,
                    $assignment->scope_type.':'.$assignment->scope_id,
                    optional($assignment->starts_on)->toDateString(),
                    optional($assignment->ends_on)->toDateString(),
                ]);
            });
            fclose($out);
        }, 'habilitations.csv', ['Content-Type' => 'text/csv']);
    }

    public function storeRequest(Request $request): RedirectResponse
    {
        AccessRequest::query()->create($request->validate([
            'name' => ['required', 'string'],
            'email' => ['required', 'email'],
            'role_code' => ['required', 'string'],
            'scope_type' => ['required', 'string'],
            'scope_id' => ['nullable', 'integer'],
            'motivation' => ['nullable', 'string'],
        ]));

        return back();
    }

    public function decideRequest(Request $request, AccessRequest $accessRequest): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', 'in:approved,rejected'],
            'decision_reason' => ['nullable', 'string'],
        ]);
        $accessRequest->update([
            ...$data,
            'decided_by' => $request->user()->id,
        ]);
        if ($data['status'] === 'approved') {
            $user = User::query()->firstOrCreate(
                ['email' => $accessRequest->email],
                ['name' => $accessRequest->name, 'password' => config('dgf.demo_password'), 'status' => 'active', 'email_verified_at' => now()],
            );
            $user->assignments()->create([
                'role_code' => $accessRequest->role_code,
                'scope_type' => $accessRequest->scope_type,
                'scope_id' => $accessRequest->scope_id,
            ]);
        }
        Audit::write('access.decide', $accessRequest, null, $data);

        return back();
    }

    public function storeReferential(Request $request): RedirectResponse
    {
        ReferentialItem::query()->create($request->validate([
            'type' => ['required', 'string'],
            'code' => ['required', 'string'],
            'label' => ['required', 'string'],
            'valid_from' => ['nullable', 'date'],
            'valid_to' => ['nullable', 'date'],
        ]));
        Audit::write('referential.create');

        return back();
    }

    public function exportReferentials(): StreamedResponse
    {
        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['type', 'code', 'label', 'valid_from', 'valid_to']);
            ReferentialItem::query()->each(function (ReferentialItem $item) use ($out) {
                fputcsv($out, [$item->type, $item->code, $item->label, optional($item->valid_from)->toDateString(), optional($item->valid_to)->toDateString()]);
            });
            fclose($out);
        }, 'referentiels.csv', ['Content-Type' => 'text/csv']);
    }

    public function importReferentials(Request $request): RedirectResponse
    {
        $request->validate(['file' => ['required', 'file', 'mimes:csv,txt']]);
        $handle = fopen($request->file('file')->getRealPath(), 'r');
        $header = fgetcsv($handle);
        while (($row = fgetcsv($handle)) !== false) {
            $record = array_combine($header, $row);
            ReferentialItem::query()->updateOrCreate(
                ['type' => $record['type'], 'code' => $record['code']],
                ['label' => $record['label'], 'valid_from' => $record['valid_from'] ?: null, 'valid_to' => $record['valid_to'] ?: null],
            );
        }
        fclose($handle);

        return back();
    }

    public function storeRate(Request $request): RedirectResponse
    {
        ExchangeRate::query()->create($request->validate([
            // UC (BAD unit of account) has 2 letters; CDC § 3.4 lists EUR, USD, UC, DTS, JPY.
            'currency_code' => ['required', 'string', 'regex:/^[A-Z]{2,5}$/'],
            'rate' => ['required', 'numeric', 'gt:0'],
            'effective_on' => ['required', 'date'],
        ]));

        return back();
    }

    public function announcement(Request $request): RedirectResponse
    {
        Announcement::query()->update(['active' => false]);
        if ($request->filled('body')) {
            Announcement::query()->create($request->validate([
                'title' => ['required', 'string'],
                'body' => ['required', 'string'],
            ]) + ['active' => true]);
        }

        return back();
    }

    public function audit(Request $request): Response|StreamedResponse
    {
        $logs = AuditLog::query()->with('user')->latest();
        if ($request->query('export') === 'csv') {
            return response()->streamDownload(function () use ($logs) {
                $out = fopen('php://output', 'w');
                fputcsv($out, ['date', 'utilisateur', 'action', 'objet']);
                $logs->each(function (AuditLog $log) use ($out) {
                    fputcsv($out, [$log->created_at, $log->user?->email, $log->action, $log->auditable_type]);
                });
                fclose($out);
            }, 'audit.csv', ['Content-Type' => 'text/csv']);
        }

        return Inertia::render('administration/audit', [
            'logs' => $logs->paginate(40),
        ]);
    }
}
