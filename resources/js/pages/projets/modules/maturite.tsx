import { Counter, ModulePage } from '@/components/dgf/module-page';
import { Empty, StatusPill } from '@/components/dgf/registre';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router } from '@inertiajs/react';

type Point = { key: string; label: string; status: string; responsible: string | null; date: string | null; document_id: number | null };
type Row = {
    id: number;
    code: string;
    title: string;
    status: string;
    ministry: string | null;
    points: Point[];
    validated: number;
    studies: { aps: string | null; apd: string | null; dao: string | null };
    eies: { sent_on: string | null; validated_on: string | null };
    oldest: string | null;
    outdated: boolean;
};

const TONE: Record<string, string> = {
    valide: 'bg-dgf-green-soft border-[#CFE6D9] text-dgf-green-ink dark:bg-[#27865B]/15',
    en_cours: 'bg-dgf-orange-soft border-[#F2D3B4] text-dgf-orange-ink dark:bg-[#E98735]/15',
    a_faire: 'border-dgf-line text-dgf-muted',
};

/** Préparer: the seven points to validate before signature, per project not yet in force (DT-29). Entered on the project sheet. */
export default function Maturite({
    statuses,
    maxAge,
    rows,
    editable,
}: {
    statuses: Record<string, string>;
    maxAge: number | null;
    rows: Row[];
    editable: string[];
}) {
    // the date follows the status: today when a point is validated, the previous date otherwise
    const update = (row: Row, p: Point, status: string) =>
        router.post(
            `/projets/${row.id}/maturite`,
            {
                key: p.key,
                status,
                responsible: p.responsible,
                date: status === 'valide' ? new Date().toISOString().slice(0, 10) : p.date,
                document_id: p.document_id,
            },
            { preserveScroll: true },
        );
    return (
        <ModulePage
            module="preparation"
            title="Préparation et démarrage"
            tab="Maturité des projets"
            meta="Les 7 points à valider avant la signature, pour les projets en maturation ou signés"
        >
            <div className="grid gap-4 sm:grid-cols-3">
                <Counter label="Projets suivis" value={rows.length} />
                <Counter
                    label="Prêts pour la signature"
                    value={rows.filter((r) => r.validated === 7).length}
                    tone="green"
                    note="7 points validés sur 7"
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
                                    <span className="dgf-num text-sm font-bold">{row.validated} / 7</span>
                                </span>
                            </div>
                            <p className="text-dgf-muted mt-1 text-xs">
                                Études : APS {date(row.studies.aps)} · APD {date(row.studies.apd)} · DAO {date(row.studies.dao)} · EIES{' '}
                                {row.eies.validated_on
                                    ? `validée le ${date(row.eies.validated_on)}`
                                    : row.eies.sent_on
                                      ? `envoyée le ${date(row.eies.sent_on)}, non validée`
                                      : 'non envoyée'}
                            </p>
                            {row.outdated && (
                                <p className="text-dgf-danger mt-1 text-xs font-semibold">
                                    Étude la plus ancienne du {date(row.oldest)} : à actualiser avant la signature.
                                </p>
                            )}
                            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                {row.points.map((p) => (
                                    <li key={p.key} className={cn('rounded-xl border p-2.5 text-sm', TONE[p.status])}>
                                        <span className="text-dgf-ink block font-medium">{p.label}</span>
                                        <span className="block text-xs font-semibold">
                                            {statuses[p.status]}
                                            {p.date && ` · ${date(p.date)}`}
                                        </span>
                                        <span className="text-dgf-muted block truncate text-xs" title={p.responsible ?? undefined}>
                                            {p.responsible ?? 'Responsable non renseigné'}
                                        </span>
                                        {editable.includes(p.key) && (
                                            <select
                                                aria-label={`Statut : ${p.label}`}
                                                value={p.status}
                                                onChange={(e) => update(row, p, e.target.value)}
                                                className="border-dgf-line mt-1.5 w-full rounded-lg border bg-white px-2 py-1 text-xs dark:bg-white/5"
                                            >
                                                {Object.entries(statuses).map(([k, l]) => (
                                                    <option key={k} value={k}>
                                                        {l}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                    </li>
                                ))}
                            </ul>
                            <Link href={`/projets/${row.id}#maturite`} className="dgf-link mt-3 inline-block text-xs font-semibold">
                                {editable.length ? 'Responsables, dates d’études et pièces : ouvrir la fiche projet' : 'Ouvrir la fiche projet'}
                            </Link>
                        </section>
                    ))}
                </div>
            )}
        </ModulePage>
    );
}
