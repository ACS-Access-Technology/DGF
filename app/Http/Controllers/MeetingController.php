<?php

namespace App\Http\Controllers;

use App\Models\Meeting;
use App\Models\MeetingDecision;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Module 9 — meetings, governance bodies, agendas and decisions (CDC § 5.9); attendance feeds module 12. */
class MeetingController extends Controller
{
    public function index(Request $request): Response
    {
        $access = Access::for($request->user());
        $meetings = $this->scoped($request)->with(['project:id,code,title', 'decisions', 'attendances'])->orderBy('starts_at')->get();

        return Inertia::render('reunions/index', [
            'bodies' => Meeting::BODIES,
            'meetings' => $meetings->map(fn (Meeting $m) => [
                'id' => $m->id, 'body' => $m->body, 'title' => $m->title, 'starts_at' => $m->starts_at->toIso8601String(), 'room' => $m->room,
                'agenda' => $m->agenda, 'minutes' => $m->minutes, 'status' => $m->status, 'token' => $m->checkin_token, 'project' => $m->project,
                'decisions' => $m->decisions->map(fn (MeetingDecision $d) => ['id' => $d->id, 'label' => $d->label, 'responsible' => $d->responsible, 'due_on' => $d->due_on?->toDateString(), 'status' => $d->status, 'late' => $d->due_on?->isPast() && $d->status !== 'realisee']),
                'attendees' => $m->attendances->map(fn ($a) => ['name' => $a->name, 'organization' => $a->organization, 'method' => $a->method, 'signed_at' => $a->signed_at?->toIso8601String()]),
            ]),
            'projects' => $access->projects()->orderBy('code')->get(['id', 'code']),
            'can' => ['create' => $access->allows('reunions', 'C'), 'update' => $access->allows('reunions', 'M') || $access->allows('reunions', 'C')],
        ]);
    }

    /** REU-03 / REU-04: schedule a meeting of a governance body. */
    public function store(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('reunions', 'C'), 403);
        $data = $request->validate([
            'body' => ['required', Rule::in(array_keys(Meeting::BODIES))],
            'title' => ['required', 'string', 'max:255'],
            'starts_at' => ['required', 'date'],
            'room' => ['nullable', 'string', 'max:120'],
            'project_id' => ['nullable', 'integer', Rule::exists('projects', 'id')],
            'agenda' => ['nullable', 'string'],
        ]);
        $meeting = Meeting::query()->create([...$data, 'status' => 'planifiee', 'checkin_token' => Str::random(32)]);
        Audit::write('meeting.create', $meeting, null, ['title' => $meeting->title]);

        return back();
    }

    /** Status: convene → hold → close (minutes required to close, REU-05). */
    public function status(Request $request, Meeting $meeting): RedirectResponse
    {
        $this->authorizeMeeting($request, $meeting);
        $data = $request->validate(['status' => ['required', 'in:convoquee,tenue,cloturee'], 'minutes' => ['required_if:status,cloturee', 'nullable', 'string']]);
        $meeting->update(array_filter($data, fn ($v) => $v !== null));
        Audit::write('meeting.status', $meeting, null, ['status' => $data['status']]);

        return back();
    }

    /** REU-06: decisions and commitments with owner and deadline. */
    public function decision(Request $request, Meeting $meeting): RedirectResponse
    {
        $this->authorizeMeeting($request, $meeting);
        $data = $request->validate(['label' => ['required', 'string', 'max:255'], 'responsible' => ['nullable', 'string', 'max:120'], 'due_on' => ['nullable', 'date']]);
        $meeting->decisions()->create($data);

        return back();
    }

    public function decisionStatus(Request $request, MeetingDecision $decision): RedirectResponse
    {
        $this->authorizeMeeting($request, $decision->meeting);
        $decision->update($request->validate(['status' => ['required', 'in:a_faire,en_cours,realisee']]));

        return back();
    }

    /** PRE-01: the QR code opens a confirmation page; reading it never signs (a GET has no side effect). */
    public function checkin(Request $request, string $token): Response
    {
        $meeting = Meeting::query()->where('checkin_token', $token)->firstOrFail();

        return Inertia::render('presences/emargement', [
            'meeting' => ['title' => $meeting->title, 'starts_at' => $meeting->starts_at?->toIso8601String(), 'room' => $meeting->room],
            'token' => $token,
            'signed' => $meeting->attendances()->where('name', $request->user()->name)->exists(),
            'closed' => $meeting->attendance_validated_at !== null,
        ]);
    }

    /** PRE-01 / PRE-02: QR signature, one per person, refused once the sheet is validated. */
    public function sign(Request $request, string $token): RedirectResponse
    {
        $meeting = Meeting::query()->where('checkin_token', $token)->firstOrFail();
        abort_if($meeting->attendance_validated_at !== null, 422, 'La feuille est validée : elle n’est plus modifiable.');
        $user = $request->user();
        $attendance = $meeting->attendances()->firstOrCreate(['name' => $user->name], ['user_id' => $user->id, 'organization' => 'DGF / DSEPPP', 'method' => 'qr', 'signed_at' => now()]);
        if ($attendance->wasRecentlyCreated) {
            Audit::write('attendance.qr_sign', $meeting, null, ['attendance_id' => $attendance->id]);
        }

        return redirect()->route('meetings.index')->with('status', 'Présence enregistrée.');
    }

    private function scoped(Request $request): Builder
    {
        $access = Access::for($request->user());

        return Meeting::query()->where(fn (Builder $q) => $q->whereNull('project_id')->orWhereIn('project_id', $access->projects()->select('id')));
    }

    private function authorizeMeeting(Request $request, Meeting $meeting): void
    {
        $access = Access::for($request->user());
        abort_unless($access->allows('reunions', 'M') || $access->allows('reunions', 'C'), 403);
        abort_unless($this->scoped($request)->whereKey($meeting->id)->exists(), 403);
    }
}
