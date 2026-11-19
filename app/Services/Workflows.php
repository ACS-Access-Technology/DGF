<?php

namespace App\Services;

use App\Models\Correspondence;
use App\Models\User;
use App\Models\WorkflowAction;
use App\Models\WorkflowDefinition;
use App\Models\WorkflowInstance;
use App\Notifications\DgfNotice;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Validation\ValidationException;

class Workflows
{
    public static function start(Correspondence $mail): WorkflowInstance
    {
        $definition = WorkflowDefinition::query()->where('code', 'courrier_sortant')->firstOrFail();
        $instance = WorkflowInstance::query()->create([
            'workflow_definition_id' => $definition->id,
            'subject_type' => $mail::class,
            'subject_id' => $mail->id,
            'current_position' => 1,
            'status' => 'en_cours',
        ]);
        $mail->update([
            'workflow_instance_id' => $instance->id,
            'status' => 'en_circuit',
        ]);
        self::notifyStep($instance);

        return $instance;
    }

    public static function act(WorkflowInstance $instance, User $user, string $action, ?string $reason, ?int $reassignTo = null): void
    {
        $step = $instance->definition->steps()->where('position', $instance->current_position)->firstOrFail();
        $access = Access::for($user);
        if (! in_array($step->role_code, $access->roleCodes(), true) || ! $access->allows('courriers', 'V')) {
            abort(403);
        }
        if (in_array($action, ['rejeter', 'retourner'], true) && blank($reason)) {
            throw ValidationException::withMessages(['reason' => 'Le motif est obligatoire.']);
        }

        WorkflowAction::query()->create([
            'workflow_instance_id' => $instance->id,
            'user_id' => $user->id,
            'action' => $action,
            'reason' => $reason,
            'reassigned_to' => $reassignTo,
        ]);

        $mail = Correspondence::query()->findOrFail($instance->subject_id);
        if ($action === 'valider') {
            $next = $instance->definition->steps()->where('position', '>', $instance->current_position)->orderBy('position')->first();
            if ($next) {
                $instance->update(['current_position' => $next->position, 'status' => 'en_cours']);
                self::notifyStep($instance);
            } else {
                $instance->update(['status' => 'valide']);
                $mail->update(['status' => 'valide']);
                $mail->creator?->notify(new DgfNotice('Courrier visé', "Le courrier {$mail->number} a terminé son circuit de visa.", '/courriers/'.$mail->id));
            }
        } elseif ($action === 'rejeter') {
            $instance->update(['status' => 'rejete']);
            $mail->update(['status' => 'rejete']);
            $mail->creator?->notify(new DgfNotice('Courrier rejeté', "Le courrier {$mail->number} a été rejeté : {$reason}", '/courriers/'.$mail->id));
        } elseif ($action === 'retourner') {
            $instance->update(['current_position' => 1, 'status' => 'en_cours']);
            $mail->update(['status' => 'enregistre']);
        }

        Audit::write('workflow.'.$action, $instance, null, ['reason' => $reason]);
    }

    private static function notifyStep(WorkflowInstance $instance): void
    {
        $step = $instance->definition->steps()->where('position', $instance->current_position)->first();
        if (! $step) {
            return;
        }
        User::query()->where('status', 'active')->get()->each(function (User $user) use ($step) {
            if (in_array($step->role_code, Access::for($user)->roleCodes(), true)) {
                $user->notify(new DgfNotice('Circuit de validation', 'Une étape de courrier vous est soumise.', '/courriers'));
            }
        });
    }
}
