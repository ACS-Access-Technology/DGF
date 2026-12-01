<?php

namespace App\Services;

use App\Models\Exemption;
use App\Models\ExemptionReview;
use App\Models\User;
use App\Support\Audit;

/**
 * Single shared exemption file (PROJECT_BASELINE § 5 C): the administrations of `dgf.exemption_administrations` each
 * record their visa on the same file. All visas given: approved; one rejection: rejected. The decision lifts the blockers.
 */
class Exemptions
{
    public static function ensureReviews(Exemption $exemption): void
    {
        foreach (array_values(config('dgf.exemption_administrations')) as $i => $administration) {
            ExemptionReview::query()->firstOrCreate(['exemption_id' => $exemption->id, 'administration' => $administration], ['position' => $i + 1]);
        }
    }

    public static function review(Exemption $exemption, string $administration, string $status, ?string $comment, User $by): void
    {
        self::ensureReviews($exemption);
        $review = $exemption->reviews()->where('administration', $administration)->firstOrFail();
        $before = $review->only(['status', 'comment']);
        $review->update(['status' => $status, 'comment' => $comment, 'user_id' => $by->id, 'acted_at' => now()]);
        Audit::write('exemption.review', $exemption, $before, ['administration' => $administration, 'status' => $status, 'comment' => $comment]);

        $statuses = $exemption->reviews()->pluck('status');
        $decision = match (true) {
            $statuses->contains('rejete') => 'rejete',
            $statuses->every(fn ($s) => $s === 'vise') => 'approuve',
            default => null,
        };
        if ($decision) {
            $exemption->update(['status' => $decision, 'decided_on' => now()->toDateString()]);
            Audit::write('exemption.decide', $exemption, null, ['status' => $decision, 'via' => 'visas']);
            Blockers::liftForExemption($exemption, $by);
        }
    }
}
