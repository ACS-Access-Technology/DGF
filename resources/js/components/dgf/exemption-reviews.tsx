import { promptDialog } from '@/components/dgf/ask';
import { Btn } from '@/components/dgf/form';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { router } from '@inertiajs/react';

export type Review = {
    administration: string;
    position: number;
    status: string;
    comment: string | null;
    acted_at: string | null;
    user: string | { name: string } | null;
};

const REVIEW: Record<string, string> = { en_attente: 'En attente', vise: 'Visé', complement: 'Complément demandé', rejete: 'Rejeté' };

/**
 * The administrations' visas on the single shared exemption file (PROJECT_BASELINE § 5 C), in circuit order.
 * A profile holding « V » on exemptions records each administration's visa; all visas approve the file, a rejection closes it.
 */
export function ExemptionReviews({ id, reference, reviews, canReview }: { id: number; reference: string; reviews: Review[]; canReview: boolean }) {
    const act = async (administration: string, status: string) => {
        const comment =
            status === 'vise'
                ? ''
                : await promptDialog(
                      status === 'rejete'
                          ? { title: `Rejeter le dossier ${reference} ?`, message: `Au nom de ${administration}. Le dossier sera clos.`, label: 'Motif du rejet', required: true, confirmLabel: 'Rejeter le dossier', tone: 'danger' }
                          : { title: `Demander un complément sur ${reference}`, message: `Au nom de ${administration}.`, label: 'Complément demandé', required: true, confirmLabel: 'Envoyer la demande' },
                  );
        if (comment === null) return;
        router.post(`/exonerations/${id}/visa`, { administration, status, comment }, { preserveScroll: true });
    };
    const given = reviews.filter((r) => r.status === 'vise').length;

    return (
        <div>
            <p className="text-dgf-muted mb-1.5 text-xs font-semibold">
                Visas des administrations · {given}/{reviews.length}
            </p>
            <ol className="grid gap-1.5 sm:grid-cols-5" aria-label={`Visas sur le dossier ${reference}`}>
                {reviews.map((r) => (
                    <li
                        key={r.administration}
                        className={cn(
                            'rounded-xl p-2 text-xs ring-1',
                            r.status === 'vise'
                                ? 'bg-[#EAF5EE] ring-[#CFE6D9] dark:bg-[#27865B]/15 dark:ring-white/10'
                                : r.status === 'rejete'
                                  ? 'bg-[#FDECEA] ring-[#F5C2BD] dark:bg-[#B42318]/20'
                                  : 'bg-[#FFF8F1] ring-[#F2D3B4] dark:bg-white/5 dark:ring-white/10',
                        )}
                    >
                        <b className="text-dgf-ink block">
                            {r.position}. {r.administration}
                        </b>
                        <span className="text-dgf-muted block">
                            {REVIEW[r.status] ?? r.status}
                            {r.acted_at && ` le ${date(r.acted_at)}`}
                        </span>
                        {r.comment && <span className="text-dgf-muted block italic">{r.comment}</span>}
                        {canReview && r.status !== 'vise' && (
                            <span className="mt-1.5 flex flex-wrap gap-1">
                                <Btn variant="green" className="h-6 px-2 text-[0.7rem]" onClick={() => act(r.administration, 'vise')}>
                                    Viser
                                </Btn>
                                <Btn variant="secondary" className="h-6 px-2 text-[0.7rem]" onClick={() => act(r.administration, 'complement')}>
                                    Complément
                                </Btn>
                                <Btn variant="danger" className="h-6 px-2 text-[0.7rem]" onClick={() => act(r.administration, 'rejete')}>
                                    Rejeter
                                </Btn>
                            </span>
                        )}
                    </li>
                ))}
            </ol>
        </div>
    );
}
