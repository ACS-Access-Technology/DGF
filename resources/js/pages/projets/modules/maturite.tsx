import { Counter, ModulePage } from '@/components/dgf/module-page';
import { Empty, StatusPill } from '@/components/dgf/registre';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router } from '@inertiajs/react';
import { Check } from 'lucide-react';

type Row = {
    id: number;
    code: string;
    title: string;
    status: string;
    ministry: string | null;
    maturity: Record<string, { done: boolean; date: string | null; note: string | null }>;
    done: number;
    oldest: string | null;
    outdated: boolean;
};

/** Préparer: maturity checklist of the projects not yet in force (01 § 4.1, § 5.6). */
/** A study dated more than `years` ago must be updated (same rule as alert A14). */
const outdated = (date: string, years: number) => {
    const limit = new Date(date);
    limit.setFullYear(limit.getFullYear() + years);
    return limit < new Date();
};

export default function Maturite({
    items,
    maxAge,
    rows,
    canUpdate,
}: {
    items: Record<string, string>;
    maxAge: number | null;
    rows: Row[];
    canUpdate: boolean;
}) {
    const total = Object.keys(items).length;
    const today = new Date().toISOString().slice(0, 10);
    const save = (row: Row, key: string, done: boolean, when: string | null) =>
        router.post(`/projets/${row.id}/maturite`, { key, done, date: when }, { preserveScroll: true });

    return (
        <ModulePage
            module="preparation"
            title="Préparation et démarrage"
            tab="Maturité des projets"
            meta="Études, EIES, réinstallation et emprises des projets en maturation ou signés"
        >
            <div className="grid gap-4 sm:grid-cols-3">
                <Counter label="Projets suivis" value={rows.length} />
                <Counter
                    label="Prêts pour la signature"
                    value={rows.filter((r) => r.done === total).length}
                    tone="green"
                    note={`${total} éléments validés`}
                />
                <Counter
                    label="Études à actualiser"
                    value={rows.filter((r) => r.outdated).length}
                    tone={rows.some((r) => r.outdated) ? 'danger' : 'ink'}
                    note={maxAge ? `plus de ${maxAge} ans` : 'Ancienneté maximale en attente de validation DSEPPP'}
                />
            </div>
            {rows.length === 0 ? (
                <Empty>Aucun projet en maturation ou signé dans votre périmètre.</Empty>
            ) : (
                <div className="grid gap-4">
                    {rows.map((row) => (
                        <section key={row.id} className="dgf-panel p-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Link href={`/projets/${row.id}`} className="min-w-0">
                                    <span className="text-dgf-muted font-mono text-xs font-semibold">{row.code}</span>
                                    <span className="text-dgf-ink hover:text-dgf-orange-ink ml-2 font-semibold">{row.title}</span>
                                </Link>
                                <span className="flex items-center gap-2">
                                    <StatusPill status={row.status} />
                                    <span className="dgf-num text-sm font-bold">
                                        {row.done} / {total}
                                    </span>
                                </span>
                            </div>
                            {row.outdated && (
                                <p className="text-dgf-danger mt-2 text-xs font-semibold">
                                    Étude la plus ancienne du {date(row.oldest)} : à actualiser avant la signature.
                                </p>
                            )}
                            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                {Object.entries(items).map(([key, label]) => {
                                    const item = row.maturity[key];
                                    return (
                                        <li key={key}>
                                            <div
                                                className={cn(
                                                    'flex w-full items-start gap-2 rounded-xl border p-2.5 text-sm',
                                                    item.done ? 'bg-dgf-green-soft border-[#CFE6D9] dark:bg-[#27865B]/15' : 'border-dgf-line',
                                                )}
                                            >
                                                <button
                                                    type="button"
                                                    disabled={!canUpdate}
                                                    aria-pressed={item.done}
                                                    aria-label={`${label} : ${item.done ? 'validé' : 'non validé'}`}
                                                    onClick={() => save(row, key, !item.done, item.done ? item.date : today)}
                                                    className={cn(
                                                        'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border',
                                                        item.done ? 'border-dgf-green bg-dgf-green text-white' : 'border-dgf-stone',
                                                    )}
                                                >
                                                    {item.done && <Check className="size-3" />}
                                                </button>
                                                <span className="min-w-0">
                                                    {label}
                                                    {item.done ? (
                                                        <input
                                                            type="date"
                                                            aria-label={`Date de validation : ${label}`}
                                                            disabled={!canUpdate}
                                                            defaultValue={item.date ?? ''}
                                                            max={today}
                                                            onBlur={(e) =>
                                                                e.target.value && e.target.value !== item.date && save(row, key, true, e.target.value)
                                                            }
                                                            className="border-dgf-line mt-1 block rounded-md border bg-white px-1.5 py-0.5 text-xs dark:bg-transparent"
                                                        />
                                                    ) : item.note ? (
                                                        <span className="block text-xs font-semibold text-[#9C5118] dark:text-[#FFB36B]">
                                                            {item.note}
                                                        </span>
                                                    ) : (
                                                        <span className="text-dgf-muted block text-xs">Non renseigné</span>
                                                    )}
                                                    {item.done && maxAge && item.date && outdated(item.date, maxAge) && (
                                                        <span className="text-dgf-danger block text-xs font-semibold">
                                                            Plus de {maxAge} ans : à actualiser
                                                        </span>
                                                    )}
                                                </span>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    ))}
                </div>
            )}
        </ModulePage>
    );
}
