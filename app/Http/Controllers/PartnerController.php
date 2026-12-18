<?php

namespace App\Http\Controllers;

use App\Models\Alert;
use App\Models\Exemption;
use App\Models\Market;
use App\Models\Project;
use App\Models\RoleAssignment;
use App\Support\Access;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * « Partenaires › Acteurs » (PROJECT_BASELINE § 6): one directory of the donors, project units, technical ministries and
 * cross-cutting administrations of the user's scope, with category, contacts, projects, responsibilities and the actions
 * waiting for them (open alerts naming them). Read-only, derived from the shared records.
 */
class PartnerController extends Controller
{
    private const RESPONSIBILITIES = [
        'ptf' => 'Finance le projet ; répond à ses demandes d’ANO ; suit les recommandations de ses missions.',
        'ugp' => 'Exécute le projet ; tient le PTBA et le rapport mensuel ; signale les blocages.',
        'ministere' => 'Assure la tutelle technique ; suit les formalités terrain (EIES, emprises) ; lève les conditions qui lui reviennent.',
    ];

    /** « Partenaires › Bailleurs » (static mock-up): the projects and financings of each donor of the scope, with disbursement and blocked files. */
    public function donors(Request $request): Response
    {
        abort_if(Access::for($request->user())->hasRole('ptf'), 403);
        $projects = Access::for($request->user())->projects()->with(\App\Services\Portfolio::WITH)->orderBy('code')->get();

        return Inertia::render('partenaires/bailleurs', ['rows' => \App\Services\Overview::donors($projects, $projects->pluck('id')->all() ?: [0])]);
    }

    public function __invoke(Request $request): Response
    {
        abort_if(Access::for($request->user())->hasRole('ptf'), 403);
        $projects = Access::for($request->user())->projects()
            ->with(['ministry:id,label', 'ugp:id,label', 'agreements.donor:id,label', 'agreements.conditions', 'stakeholders'])
            ->orderBy('code')->get();
        $ids = $projects->pluck('id')->all() ?: [0];
        $assignments = RoleAssignment::query()->with('user:id,name,email,function,status')->get()
            ->filter(fn (RoleAssignment $a) => $a->user?->status === 'active');
        $alerts = Alert::query()->whereIn('project_id', $ids)->whereIn('status', ['nouvelle', 'prise_en_compte'])->whereNotNull('severity')->with('project:id,code')->get();

        $entry = fn (string $key, string $category, string $label, Collection $linked, Collection $contacts, string $responsibilities, array $names) => [
            'key' => $key.'-'.Str::slug($label),
            'category' => $category,
            'label' => $label,
            'responsibilities' => $responsibilities,
            'projects' => $linked->map(fn (Project $p) => ['id' => $p->id, 'code' => $p->code, 'title' => $p->title])->values()->all(),
            'contacts' => collect($contacts)->merge($this->stakeholders($linked, $label))->unique('name')->values()->all(),
            // open alerts of this actor's projects that name it as the one who must act
            'pending' => $alerts->whereIn('project_id', $linked->pluck('id')->all())->filter(fn ($a) => $a->responsible && collect($names)->contains(fn ($n) => Str::contains(Str::lower($a->responsible), Str::lower($n))))
                ->map(fn ($a) => ['id' => $a->id, 'subject' => $a->subject, 'project' => $a->project?->code, 'projectId' => $a->project_id])->values()->all(),
        ];

        $actors = collect();
        foreach ($projects->flatMap(fn (Project $p) => $p->agreements->where('is_counterpart', false)->pluck('donor'))->filter()->unique('id') as $d) {
            $actors->push($entry('ptf', 'PTF / Bailleur', $d->label, $projects->filter(fn (Project $p) => $p->agreements->contains('donor_id', $d->id)),
                $this->users($assignments, 'ptf', 'donor', [$d->id]), self::RESPONSIBILITIES['ptf'], [$d->label]));
        }
        foreach ($projects->pluck('ugp')->filter()->unique('id') as $u) {
            $linked = $projects->where('ugp_id', $u->id);
            $actors->push($entry('ugp', 'UGP', $u->label, $linked, $this->users($assignments, 'ugp', 'project', $linked->pluck('id')->all()), self::RESPONSIBILITIES['ugp'], [$u->label]));
        }
        foreach ($projects->pluck('ministry')->filter()->unique('id') as $m) {
            $linked = $projects->where('ministry_id', $m->id);
            $actors->push($entry('ministere', 'Ministère technique', $m->label, $linked,
                $this->users($assignments, 'ministere', 'ministry', [$m->id])->merge($this->users($assignments, 'ministere', 'sector', $linked->pluck('sector_id')->filter()->all())),
                self::RESPONSIBILITIES['ministere'], [$m->label, 'Ministère technique']));
        }
        // cross-cutting administrations (config/dgf.php › administrations): the projects where they hold a file, an ANO or a condition
        $exemptions = Exemption::query()->whereIn('project_id', $ids)->with('reviews')->get();
        $dgmp = Market::query()->whereIn('project_id', $ids)->whereHas('noObjections', fn ($q) => $q->where('authority', 'DGMP'))->pluck('project_id');
        foreach (config('dgf.administrations') as $code => [$name, $role]) {
            $involved = $projects->filter(fn (Project $p) => $exemptions->where('project_id', $p->id)->contains(fn ($e) => $e->administration === $code || $e->reviews->contains('administration', $code))
                || ($code === 'DGMP' && $dgmp->contains($p->id))
                || $p->agreements->flatMap->conditions->contains(fn ($c) => Str::contains((string) $c->responsible, $code)));
            $actors->push($entry('admin', 'Administration transversale', "{$name} ({$code})", $involved,
                $code === 'DGMP' ? $this->users($assignments, 'dgmp', 'project', $ids) : collect(), $role, [$code]));
        }

        return Inertia::render('partenaires/index', [
            'actors' => $actors->values(),
            'categories' => ['PTF / Bailleur', 'UGP', 'Ministère technique', 'Administration transversale'],
        ]);
    }

    /** Platform accounts of a role whose scope covers one of the given ids. */
    private function users(Collection $assignments, string $role, string $scope, array $ids): Collection
    {
        return $assignments->where('role_code', $role)->where('scope_type', $scope)->whereIn('scope_id', $ids)
            ->map(fn (RoleAssignment $a) => ['name' => $a->user->name, 'function' => $a->user->function, 'contact' => $a->user->email])
            ->unique('contact')->values()->toBase();
    }

    /** Stakeholders recorded on the project sheets whose organisation is this actor. */
    private function stakeholders(Collection $projects, string $label): Collection
    {
        return $projects->flatMap->stakeholders
            ->filter(fn ($s) => $s->organization && (str_contains($label, $s->organization) || str_contains($s->organization, $label)))
            ->map(fn ($s) => ['name' => $s->name, 'function' => $s->role, 'contact' => $s->contact])
            ->values();
    }
}
