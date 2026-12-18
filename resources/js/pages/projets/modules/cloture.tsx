import { confirmDialog } from '@/components/dgf/ask';
import { Btn } from '@/components/dgf/form';
import { Counter, ModulePage } from '@/components/dgf/module-page';
import { Empty, StatusPill } from '@/components/dgf/registre';
import { date, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router } from '@inertiajs/react';
import { Check } from 'lucide-react';

type Check_ = {
    id: number;
    component: string;
    checklist: { label: string; done: boolean; document_id?: number }[];
    responsible: string | null;
    validatedAt: string | null;
};
type Row = {
    id: number;
    code: string;
    title: string;
    status: string;
    endsOn: string | null;
    deadline: string | null;
    completionReport: boolean;
    open: boolean;
    opensOn: string | null;
    remaining: string | null;
    rates: { financial: number; physical: number };
    checks: Check_[];
};

/** Clôturer: the three closure components with their checklist, opened 12 months before the deadline [P] (01 § 5.7). */
export default function Cloture({
    components,
    rows,
    canUpdate,
    canValidate,
}: {
    components: Record<string, string>;
    rows: Row[];
    canUpdate: boolean;
    canValidate: boolean;
}) {
    const opened = rows.filter((r) => r.open);
    const upcoming = rows.filter((r) => !r.open);
    const full = (r: Row) => r.rates.financial >= 100 && r.rates.physical >= 100;
    const ready = opened.filter((r) => r.checks.length > 0 && r.checks.every((c) => c.validatedAt) && r.completionReport && full(r));

    return (
        <ModulePage
            module="echeances"
            title="Échéances et clôture"
            tab="Clôture et capitalisation"
            meta="La clôture s’ouvre 12 mois avant la date limite de décaissement : volets opérationnel, financier et administratif, exécution à 100 %"
        >
            <div className="grid gap-4 sm:grid-cols-3">
                <Counter label="Clôtures ouvertes" value={opened.length} />
                <Counter
                    label="Volets validés"
                    value={`${opened.flatMap((r) => r.checks).filter((c) => c.validatedAt).length} / ${opened.length * 3}`}
                    tone="green"
                />
                <Counter
                    label="Prêts à clôturer"
                    value={ready.length}
                    tone="green"
                    note="3 volets validés, rapport d’achèvement, exécution financière et physique à 100 %"
                />
            </div>
            {upcoming.length > 0 && (
                <section className="dgf-panel p-5">
                    <h2 className="dgf-eyebrow text-dgf-ink">Clôtures à venir</h2>
                    <ul className="divide-dgf-rule mt-3 divide-y">
                        {upcoming.map((r) => (
                            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                                <Link href={`/projets/${r.id}#cloture`} className="hover:text-dgf-orange-ink min-w-0">
                                    <span className="text-dgf-muted font-mono text-xs">{r.code}</span> {r.title}
                                </Link>
                                <span className="text-xs">
                                    {r.opensOn ? (
                                        <>
                                            Ouverture le <b>{date(r.opensOn)}</b> · dans <b>{r.remaining}</b>
                                        </>
                                    ) : (
                                        'Non calculable : date limite de décaissement non saisie'
                                    )}
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            {opened.length === 0 ? (
                <Empty>Aucune clôture ouverte.</Empty>
            ) : (
                opened.map((r) => (
                    <section key={r.id} className="dgf-panel p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Link href={`/projets/${r.id}#cloture`} className="text-dgf-ink hover:text-dgf-orange-ink min-w-0 font-semibold">
                                <span className="text-dgf-muted font-mono text-xs">{r.code}</span> {r.title}
                            </Link>
                            <span className="text-dgf-muted flex items-center gap-2 text-xs">
                                <StatusPill status={r.status} />
                                Date limite {date(r.deadline)} · fin {date(r.endsOn)} · rapport d’achèvement{' '}
                                {r.completionReport ? 'déposé' : 'non déposé'}
                            </span>
                        </div>
                        <p className={cn('mt-2 text-xs', full(r) ? 'text-dgf-green-ink' : 'text-dgf-orange-ink font-semibold')}>
                            Exécution financière {pct(r.rates.financial)} · exécution physique {pct(r.rates.physical)}{' '}
                            {full(r) ? '' : '(100 % requis pour clôturer)'}
                        </p>
                        <div className="mt-4 grid gap-3 lg:grid-cols-3">
                            {r.checks.map((c) => {
                                const done = c.checklist.filter((i) => i.done).length;
                                return (
                                    <div
                                        key={c.id}
                                        className={cn(
                                            'rounded-2xl border p-4',
                                            c.validatedAt ? 'bg-dgf-green-soft border-[#CFE6D9] dark:bg-[#27865B]/15' : 'border-dgf-line',
                                        )}
                                    >
                                        <p className="text-sm font-semibold">{components[c.component] ?? c.component}</p>
                                        <p className="text-dgf-muted text-xs">
                                            {c.responsible ?? 'Responsable non renseigné'} · {done} / {c.checklist.length}
                                        </p>
                                        <ul className="mt-2 grid gap-1">
                                            {c.checklist.map((item, i) => (
                                                <li
                                                    key={i}
                                                    // done items (document attached) are greyed out: only what is still missing stands out (owner request of 02/12/2026)
                                                    className={cn('flex flex-wrap items-center gap-2 rounded-[5px] px-1.5 py-1 text-sm', item.done && 'bg-[#F1F2F4] text-[#8A938D] dark:bg-white/5 dark:text-white/40')}
                                                >
                                                    {/* Q38: an item is done once its supporting document is filed, never ticked by hand */}
                                                    <span
                                                        aria-label={item.done ? 'Pièce déposée' : 'Pièce attendue'}
                                                        className={cn(
                                                            'flex size-4 shrink-0 items-center justify-center rounded border',
                                                            item.done ? 'border-dgf-green bg-dgf-green text-white' : 'border-dgf-stone',
                                                        )}
                                                    >
                                                        {item.done && <Check className="size-3" />}
                                                    </span>
                                                    <span className="min-w-0 flex-1">{item.label}</span>
                                                    {item.document_id ? (
                                                        <a href={`/documents/${item.document_id}`} className="dgf-link text-xs">
                                                            pièce
                                                        </a>
                                                    ) : (
                                                        canUpdate &&
                                                        !c.validatedAt && (
                                                            <label className="dgf-link cursor-pointer text-xs">
                                                                Joindre la pièce
                                                                <input
                                                                    type="file"
                                                                    className="sr-only"
                                                                    onChange={(e) =>
                                                                        e.target.files?.[0] &&
                                                                        router.post(`/cloture/${c.id}`, { index: i, file: e.target.files[0] }, { preserveScroll: true, forceFormData: true })
                                                                    }
                                                                />
                                                            </label>
                                                        )
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                        <div className="mt-3">
                                            {c.validatedAt ? (
                                                <p className="text-dgf-green-ink text-xs font-semibold">Validé le {date(c.validatedAt)}</p>
                                            ) : (
                                                canValidate && (
                                                    <Btn
                                                        variant="green"
                                                        className="h-8 px-3 text-xs"
                                                        disabled={done < c.checklist.length}
                                                        title={
                                                            done < c.checklist.length
                                                                ? 'Chaque élément doit avoir sa pièce justificative'
                                                                : undefined
                                                        }
                                                        onClick={async () =>
                                                            (await confirmDialog({
                                                                title: `Valider le volet ${components[c.component]} de ${r.code} ?`,
                                                                message: 'La validation est inscrite au journal et compte pour la clôture du projet.',
                                                                confirmLabel: 'Valider le volet',
                                                                tone: 'green',
                                                            })) &&
                                                            router.post(
                                                                `/projets/${r.id}/cloture`,
                                                                { component: c.component },
                                                                { preserveScroll: true },
                                                            )
                                                        }
                                                    >
                                                        Valider le volet
                                                    </Btn>
                                                )
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                ))
            )}
        </ModulePage>
    );
}
