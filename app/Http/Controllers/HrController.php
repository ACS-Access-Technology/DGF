<?php

namespace App\Http\Controllers;

use App\Models\LeaveRequest;
use App\Models\Staff;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Module 13 — internal HR follow-up of the DSEPPP (CDC § 5.13). No payroll, no statutory management (§ 3.3). */
class HrController extends Controller
{
    public function index(Request $request): Response
    {
        $access = Access::for($request->user());
        $year = now()->year;
        $staff = Staff::query()->with(['assignments' => fn ($q) => $q->orderByDesc('starts_on'), 'trainings', 'leaves' => fn ($q) => $q->latest()])->orderBy('name')->get();

        return Inertia::render('rh/index', [
            'staff' => $staff->map(fn (Staff $s) => [
                'id' => $s->id, 'registration' => $s->registration, 'name' => $s->name, 'position' => $s->position, 'department' => $s->department,
                'manager_id' => $s->manager_id, 'hired_on' => $s->hired_on?->toDateString(),
                'leave_balance' => $s->leave_days_per_year - (int) $s->leaves->where('status', 'validee')->where('kind', 'conge')->filter(fn ($l) => $l->starts_on->year === $year)->sum('days'),
                'absent_today' => $s->leaves->where('status', 'validee')->contains(fn ($l) => now()->betweenIncluded($l->starts_on, $l->ends_on->copy()->endOfDay())),
                'assignments' => $s->assignments->map(fn ($a) => ['position' => $a->position, 'department' => $a->department, 'starts_on' => $a->starts_on->toDateString(), 'ends_on' => $a->ends_on?->toDateString()]),
                'trainings' => $s->trainings->map(fn ($t) => ['title' => $t->title, 'year' => $t->year, 'kind' => $t->kind]),
            ]),
            'leaves' => LeaveRequest::query()->with('staff:id,name,department')->latest()->get()->map(fn (LeaveRequest $l) => [
                'id' => $l->id, 'kind' => $l->kind, 'starts_on' => $l->starts_on->toDateString(), 'ends_on' => $l->ends_on->toDateString(), 'days' => $l->days,
                'status' => $l->status, 'reason' => $l->reason, 'decision_reason' => $l->decision_reason, 'staff' => $l->staff,
            ]),
            'can' => ['create' => $access->allows('rh', 'C'), 'update' => $access->allows('rh', 'M'), 'validate' => $access->allows('rh', 'V')],
        ]);
    }

    /** RH-03: leave or permission request; working days counted Monday to Friday; balance checked for annual leave. */
    public function storeLeave(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('rh', 'C'), 403);
        $data = $request->validate([
            'staff_id' => ['required', 'integer', Rule::exists('staff', 'id')],
            'kind' => ['required', 'in:conge,permission,absence'],
            'starts_on' => ['required', 'date'],
            'ends_on' => ['required', 'date', 'after_or_equal:starts_on'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);
        $days = self::workingDays(Carbon::parse($data['starts_on']), Carbon::parse($data['ends_on']));
        $staff = Staff::query()->findOrFail($data['staff_id']);
        if ($data['kind'] === 'conge') {
            $taken = (int) $staff->leaves()->where('kind', 'conge')->whereIn('status', ['soumise', 'validee'])->whereYear('starts_on', Carbon::parse($data['starts_on'])->year)->sum('days');
            if ($taken + $days > $staff->leave_days_per_year) {
                throw ValidationException::withMessages(['ends_on' => "Solde insuffisant : {$days} j demandés, ".($staff->leave_days_per_year - $taken).' j disponibles.']);
            }
        }
        $leave = LeaveRequest::query()->create([...$data, 'days' => $days]);
        Audit::write('leave.request', $leave, null, ['days' => $days]);

        return back();
    }

    public function decideLeave(Request $request, LeaveRequest $leave): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('rh', 'V'), 403);
        abort_unless($leave->status === 'soumise', 422);
        $data = $request->validate(['status' => ['required', 'in:validee,rejetee'], 'reason' => ['required_if:status,rejetee', 'nullable', 'string']]);
        $leave->update(['status' => $data['status'], 'decision_reason' => $data['reason'] ?? null, 'decided_by' => $request->user()->id]);
        Audit::write('leave.'.$data['status'], $leave, null, ['reason' => $data['reason'] ?? null]);

        return back();
    }

    /** RH-01 / RH-04: personnel record and assignment history (a new position closes the previous one). */
    public function storeStaff(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('rh', 'C'), 403);
        $data = $request->validate([
            'registration' => ['required', 'string', 'max:30', Rule::unique('staff', 'registration')],
            'name' => ['required', 'string', 'max:120'],
            'position' => ['required', 'string', 'max:120'],
            'department' => ['required', 'string', 'max:120'],
            'manager_id' => ['nullable', 'integer', Rule::exists('staff', 'id')],
            'hired_on' => ['nullable', 'date'],
        ]);
        $staff = Staff::query()->create($data);
        $staff->assignments()->create(['position' => $data['position'], 'department' => $data['department'], 'starts_on' => $data['hired_on'] ?? now()->toDateString()]);
        Audit::write('staff.create', $staff);

        return back();
    }

    public function reassign(Request $request, Staff $staff): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('rh', 'M'), 403);
        $data = $request->validate(['position' => ['required', 'string', 'max:120'], 'department' => ['required', 'string', 'max:120'], 'starts_on' => ['required', 'date']]);
        $staff->assignments()->whereNull('ends_on')->update(['ends_on' => Carbon::parse($data['starts_on'])->subDay()->toDateString()]);
        $staff->assignments()->create($data);
        $before = $staff->only(['position', 'department']);
        $staff->update(['position' => $data['position'], 'department' => $data['department']]);
        Audit::write('staff.reassign', $staff, $before, $data);

        return back();
    }

    public function storeTraining(Request $request, Staff $staff): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('rh', 'M'), 403);
        $staff->trainings()->create($request->validate(['title' => ['required', 'string', 'max:160'], 'year' => ['required', 'integer', 'between:2000,2100'], 'kind' => ['required', 'in:suivie,besoin']]));

        return back();
    }

    public static function workingDays(Carbon $from, Carbon $to): int
    {
        $days = 0;
        for ($d = $from->copy(); $d->lte($to); $d->addDay()) {
            $days += $d->isWeekend() ? 0 : 1;
        }

        return $days;
    }
}
