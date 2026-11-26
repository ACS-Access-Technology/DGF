<?php

namespace App\Http\Controllers;

use App\Models\Alert;
use App\Notifications\DgfNotice;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Alerts of the user's scope (01 § 5.2, § 6): severity, figured sentence, who must act, action due date, module. */
class AlertController extends Controller
{
    public function index(Request $request): Response
    {
        $alerts = Alert::query()->with(['project:id,code,title'])->whereNotNull('severity')
            ->whereIn('project_id', Access::for($request->user())->projects()->select('id'))
            ->latest('updated_at')->get();

        return Inertia::render('alertes/index', [
            'alerts' => $alerts->map(fn (Alert $alert) => [
                'id' => $alert->id,
                'subject' => $alert->subject,
                'message' => $alert->message,
                'status' => $alert->status,
                'module' => $alert->module,
                'level' => $alert->severity === 'information' ? 'info' : $alert->severity,
                'responsible' => $alert->responsible,
                'actionDue' => $alert->action_due_on?->toDateString(),
                'project' => $alert->project,
                'since' => $alert->created_at?->toDateString(),
                'remindedAt' => $alert->reminded_at,
                'closingComment' => $alert->closing_comment,
            ])->values(),
        ]);
    }

    /** Take into account, or close by hand with a mandatory comment (01 § 6.3). */
    public function update(Request $request, Alert $alert): RedirectResponse
    {
        abort_unless(Access::for($request->user())->projects()->whereKey($alert->project_id)->exists(), 404);
        $data = $request->validate([
            'status' => ['required', 'in:prise_en_compte,traitee'],
            'comment' => ['required_if:status,traitee', 'nullable', 'string', 'max:2000'],
        ]);
        $before = $alert->status;
        $alert->update([
            'status' => $data['status'],
            'closing_comment' => $data['comment'] ?? $alert->closing_comment,
            'closed_by' => $data['status'] === 'traitee' ? $request->user()->id : null,
        ]);
        Audit::write('alert.status', $alert, ['status' => $before], $data);

        return back();
    }

    /** « Relancer »: notifies the portfolio officer and the named owner when they have an account, and keeps a trace. */
    public function remind(Request $request, Alert $alert): RedirectResponse
    {
        abort_unless(Access::for($request->user())->projects()->whereKey($alert->project_id)->exists(), 404);
        $alert->update(['reminded_at' => now()]);
        $recipients = \App\Services\Alerts::reminderRecipients($alert);
        foreach ($recipients as $person) {
            $person->notify(new DgfNotice('Relance : '.$alert->subject, $alert->message.' Responsable : '.($alert->responsible ?? 'non renseigné').'.', '/projets/'.$alert->project_id));
        }
        Audit::write('alert.remind', $alert, null, ['responsible' => $alert->responsible, 'notified' => $recipients->pluck('name')->all()]);

        return back();
    }
}
