<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use App\Models\Meeting;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Module 12 — attendance (CDC § 5.12). Sessions are the meetings of module 9; QR sign-in lives in MeetingController.
 * shortcut: offline sign-in (PRE-03, « S ») is not implemented; needs the PWA service worker.
 */
class AttendanceController extends Controller
{
    public function index(Request $request): Response
    {
        $access = Access::for($request->user());
        $meetings = $this->scoped($request)->with(['attendances' => fn ($q) => $q->orderBy('signed_at'), 'project:id,code'])->orderByDesc('starts_at')->get();

        return Inertia::render('presences/index', [
            'bodies' => Meeting::BODIES,
            'sessions' => $meetings->map(fn (Meeting $m) => [
                'id' => $m->id, 'title' => $m->title, 'body' => $m->body, 'starts_at' => $m->starts_at->toIso8601String(), 'room' => $m->room, 'status' => $m->status,
                'project' => $m->project?->code, 'token' => $m->checkin_token, 'validated_at' => $m->attendance_validated_at?->toIso8601String(),
                'attendees' => $m->attendances->map(fn (Attendance $a) => ['id' => $a->id, 'name' => $a->name, 'organization' => $a->organization, 'method' => $a->method, 'signed_at' => $a->signed_at?->toIso8601String()]),
            ]),
            'can' => ['manage' => $access->allows('presences', 'C') || $access->allows('presences', 'M')],
        ]);
    }

    /** PRE-01: sign on behalf of a participant (handwritten sheet / account); PRE-02: one signature per person. */
    public function store(Request $request, Meeting $meeting): RedirectResponse
    {
        $this->authorizeManage($request, $meeting);
        abort_if($meeting->attendance_validated_at !== null, 422, 'La feuille est validée : elle n’est plus modifiable.');
        $data = $request->validate(['name' => ['required', 'string', 'max:120'], 'organization' => ['nullable', 'string', 'max:120'], 'method' => ['required', 'in:manuscrite,compte']]);
        if ($meeting->attendances()->whereRaw('lower(name) = ?', [mb_strtolower(trim($data['name']))])->exists()) {
            throw ValidationException::withMessages(['name' => 'Ce participant a déjà émargé.']);
        }
        $meeting->attendances()->create([...$data, 'name' => trim($data['name']), 'signed_at' => now()]);

        return back();
    }

    public function validateSheet(Request $request, Meeting $meeting): RedirectResponse
    {
        $this->authorizeManage($request, $meeting);
        abort_if($meeting->attendances()->doesntExist(), 422, 'Aucun émargement à valider.');
        $meeting->update(['attendance_validated_at' => now(), 'attendance_validated_by' => $request->user()->id]);
        Audit::write('attendance.validate', $meeting, null, ['count' => $meeting->attendances()->count()]);

        return back();
    }

    /** PRE-04: exportable attendance list (CSV, UTF-8 with BOM for Excel). */
    public function export(Request $request, Meeting $meeting): StreamedResponse
    {
        abort_unless(Access::for($request->user())->allows('presences', 'L'), 403);
        abort_unless($this->scoped($request)->whereKey($meeting->id)->exists(), 403);

        return response()->streamDownload(function () use ($meeting) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\u{FEFF}");
            fputcsv($out, ['Réunion', $meeting->title, $meeting->starts_at->format('d/m/Y H:i')], ';');
            fputcsv($out, ['Nom', 'Structure', 'Mode', 'Heure'], ';');
            foreach ($meeting->attendances()->orderBy('signed_at')->get() as $a) {
                fputcsv($out, [$a->name, $a->organization, $a->method, $a->signed_at?->format('d/m/Y H:i')], ';');
            }
            fclose($out);
        }, 'presences-'.$meeting->id.'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function scoped(Request $request): Builder
    {
        return Meeting::query()->where(fn (Builder $q) => $q->whereNull('project_id')->orWhereIn('project_id', Access::for($request->user())->projects()->select('id')));
    }

    private function authorizeManage(Request $request, Meeting $meeting): void
    {
        $access = Access::for($request->user());
        abort_unless($access->allows('presences', 'C') || $access->allows('presences', 'M'), 403);
        abort_unless($this->scoped($request)->whereKey($meeting->id)->exists(), 403);
    }
}
