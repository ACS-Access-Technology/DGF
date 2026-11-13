<?php

namespace App\Services;

use App\Models\ClosureCheck;
use App\Models\FinancingAgreement;
use App\Models\Project;
use App\Support\Access;
use App\Support\Audit;
use App\Support\Money;
use Illuminate\Validation\ValidationException;

class ProjectRules
{
    public static function transition(Project $project, string $status, Access $access): void
    {
        $allowed = config("dgf.transitions.{$project->status}", []);
        if (! in_array($status, $allowed, true)) {
            throw ValidationException::withMessages([
                'status' => 'Cette transition n’est pas prévue.',
            ]);
        }

        if ($status === 'cloture') {
            if (! $access->allows('projets', 'V')) {
                throw ValidationException::withMessages(['status' => 'La clôture exige un droit de validation.']);
            }
            self::assertClosable($project);
        } elseif (! $access->allows('projets', 'M')) {
            throw ValidationException::withMessages(['status' => 'Vous ne pouvez pas modifier ce statut.']);
        }

        $before = $project->status;
        $project->update(['status' => $status]);
        if ($status === 'en_cloture') {
            self::ensureClosureChecks($project);
        }
        Audit::write('project.status', $project, ['status' => $before], ['status' => $status]);
    }

    public static function assertClosable(Project $project): void
    {
        self::ensureClosureChecks($project);
        $pending = $project->closureChecks()->whereNull('validated_at')->exists();
        if ($pending || ! $project->completion_document_id) {
            throw ValidationException::withMessages([
                'status' => 'La clôture exige les trois volets validés et le rapport d’achèvement.',
            ]);
        }
    }

    public static function ensureClosureChecks(Project $project): void
    {
        foreach (['operationnel', 'financier', 'administratif'] as $component) {
            ClosureCheck::query()->firstOrCreate([
                'project_id' => $project->id,
                'component' => $component,
            ]);
        }
    }

    public static function assertDisbursement(FinancingAgreement $agreement, string $amount, string $kind): void
    {
        if ($kind !== 'disbursement') {
            return;
        }

        $cumulative = Money::add($agreement->disbursedOriginal(), $amount);
        if (Money::exceeds($cumulative, $agreement->ceiling())) {
            throw ValidationException::withMessages([
                'amount_original' => 'Le cumul des décaissements dépasse le montant de la convention. Enregistrez un avenant.',
            ]);
        }
    }
}
