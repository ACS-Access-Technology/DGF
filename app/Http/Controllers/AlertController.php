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
        $access = Access::for($request->user());
        $alerts = \App\Services\Alerts::published(
            Alert::query()->with(['project:id,code,title', 'escalator:id,name', 'escalationAnswerer:id,name'])->whereNotNull('severity')
                ->whereIn('project_id', $access->projects()->select('id'))
                ->latest('updated_at')->get(),
        );
        $labels = ['alert.remind' => 'Acteur relancé', 'alert.status' => 'Statut modifié', 'alert.escalate' => 'Escaladée à la hiérarchie', 'alert.escalation' => 'Suite donnée à l’escalade'];
        $answer = \App\Services\Alerts::canAnswerEscalation($access);
        $history = \App\Models\AuditLog::query()->where('auditable_type', Alert::class)->whereIn('auditable_id', $alerts->pluck('id')->all() ?: [0])
            ->with('user:id,name')->oldest()->get()->groupBy('auditable_id');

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
                'category' => \App\Services\Alerts::CATEGORIES[\App\Services\Alerts::rule($alert)] ?? $alert->module,
                'recommended' => \App\Services\Alerts::RECOMMENDED[\App\Services\Alerts::rule($alert)] ?? null,
                'quick' => \App\Services\Alerts::quickAction($alert, $access),
                'escalation' => $alert->escalated_at ? [
                    'at' => $alert->escalated_at->toDateString(), 'by' => $alert->escalator?->name, 'note' => $alert->escalation_note,
                    'answer' => $alert->escalation_answer, 'answeredBy' => $alert->escalationAnswerer?->name, 'answeredAt' => $alert->escalation_answered_at?->toDateString(),
                ] : null,
                'canEscalate' => ! $access->isExternal() && ! $answer && $alert->escalated_at === null,
                'canAnswer' => $answer && $alert->escalated_at !== null && $alert->escalation_answered_at === null,
                'history' => collect([['at' => $alert->created_at?->toDateString(), 'label' => 'Alerte ouverte à partir des données du projet']])
                    ->merge(($history[$alert->id] ?? collect())->map(fn ($l) => [
                        'at' => $l->created_at->toDateString(),
                        'label' => ($l->action === 'alert.status' ? (($l->after['status'] ?? '') === 'traitee' ? 'Marquée comme traitée' : 'Prise en compte') : ($labels[$l->action] ?? $l->action)).' par '.($l->user?->name ?? 'le système')
                            .(($l->after['note'] ?? $l->after['answer'] ?? null) ? ' : '.($l->after['note'] ?? $l->after['answer']) : ''),
                    ]))
                    ->when($alert->status === 'traitee' && $alert->closing_comment, fn ($h) => $h->push(['at' => $alert->updated_at->toDateString(), 'label' => $alert->closing_comment]))
                    ->values(),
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

    /** « Escalader » (hypothesis Q35): DSEPPP officers only, with a mandatory reason. */
    public function escalate(Request $request, Alert $alert): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($access->projects()->whereKey($alert->project_id)->exists(), 404);
        abort_if($access->isExternal() || \App\Services\Alerts::canAnswerEscalation($access), 403);
        \App\Services\Alerts::escalate($alert, $request->validate(['note' => ['required', 'string', 'max:2000']])['note'], $request->user());

        return back();
    }

    /** Follow-up given to an escalation by the DSEPPP management or the DG (hypothesis Q35). */
    public function answerEscalation(Request $request, Alert $alert): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($access->projects()->whereKey($alert->project_id)->exists(), 404);
        abort_unless(\App\Services\Alerts::canAnswerEscalation($access), 403);
        \App\Services\Alerts::answerEscalation($alert, $request->validate(['answer' => ['required', 'string', 'max:2000']])['answer'], $request->user());

        return back();
    }

    /** « Relancer »: notifies the portfolio officer and the named owner when they have an account, and keeps a trace. */
    public function remind(Request $request, Alert $alert): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($access->projects()->whereKey($alert->project_id)->exists(), 404);
        // PROJECT_BASELINE § 4: « Relancer l'acteur » is the DSEPPP / DGF action
        abort_if($access->isExternal(), 403);
        $alert->update(['reminded_at' => now()]);
        $recipients = \App\Services\Alerts::reminderRecipients($alert);
        foreach ($recipients as $person) {
            $person->notify(new DgfNotice('Relance : '.$alert->subject, $alert->message.' Responsable : '.($alert->responsible ?? 'non renseigné').'.', '/projets/'.$alert->project_id));
        }
        Audit::write('alert.remind', $alert, null, ['responsible' => $alert->responsible, 'notified' => $recipients->pluck('name')->all()]);

        return back();
    }
}
