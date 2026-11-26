import { Btn, Field, TextInput } from '@/components/dgf/form';
import { Counter, ModulePage } from '@/components/dgf/module-page';
import { Empty } from '@/components/dgf/registre';
import { date, money, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import { useState } from 'react';

type Row = {
    id: number;
    reference: string;
    title: string;
    project: { id: number; code: string; title: string };
    contractor: string | null;
    amount: number;
    serviceOrderOn: string | null;
    contractDays: number | null;
    endOn: string | null;
    consumed: number | null;
    physical: number | null;
    financial: number | null;
    late: boolean;
    amendments: { count: number; amount: number | null; reason: string | null };
    reserves: string | null;
    reservesLiftedOn: string | null;
    localSme: boolean;
    advance: boolean;
    guarantees: boolean;
    paid: number | null;
};

/** Exécuter: execution of the contracts, consumed delay against physical and financial progress (02 § 4, alert A08). */
export default function SuiviMarches({ threshold, rows, canUpdate }: { threshold: number | null; rows: Row[]; canUpdate: boolean }) {
    const [editing, setEditing] = useState<number | null>(null);
    const late = rows.filter((r) => r.late);
    const sme = rows.filter((r) => r.localSme && r.late);

    return (
        <ModulePage module="marches" title="Marchés" tab="Suivi de l’exécution" meta="Délai consommé, avancement physique et avancement financier de chaque marché en exécution">
            <div className="grid gap-4 sm:grid-cols-3">
                <Counter label="Marchés en exécution" value={rows.length} />
                <Counter label="Marchés en retard" value={late.length} tone={late.length ? 'danger' : 'green'} note={threshold ? `délai consommé supérieur de plus de ${threshold} points à l’avancement` : 'Seuil en attente de validation DSEPPP'} />
                <Counter label="PME locales en difficulté" value={sme.length} tone={sme.length ? 'orange' : 'ink'} />
            </div>
            {rows.length === 0 ? (
                <Empty>Aucun marché en exécution dans votre périmètre.</Empty>
            ) : (
                <>
                    <Scatter rows={rows} />
                    <div className="grid gap-3">
                        {[...late, ...rows.filter((r) => !r.late)].map((r) => (
                            <section key={r.id} className={cn('dgf-panel p-5', r.late && 'ring-1 ring-dgf-danger/40')}>
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-dgf-ink">
                                            {r.reference} · {r.title}
                                        </p>
                                        <p className="text-xs text-dgf-muted">
                                            <Link href={`/projets/${r.project.id}`} className="dgf-link">
                                                {r.project.code}
                                            </Link>{' '}
                                            · {r.contractor ?? 'Entreprise non renseignée'}
                                            {r.localSme && ' · PME locale'} · <span title={money(r.amount)}>{moneyShort(r.amount)} FCFA</span>
                                        </p>
                                    </div>
                                    {r.late && <span className="rounded-full bg-dgf-danger-soft px-2.5 py-0.5 text-xs font-bold text-dgf-danger">En retard</span>}
                                </div>
                                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                                    <Bar label="Délai consommé" value={r.consumed} color="bg-[#273142] dark:bg-white/70" empty="Non calculable : ordre de service ou délai contractuel non saisi" />
                                    <Bar label="Avancement physique" value={r.physical} color="bg-dgf-green" empty="Non renseigné : aucun attachement saisi" />
                                    <Bar label="Avancement financier" value={r.financial} color="bg-[#E98735]" empty="Non renseigné : aucun décompte payé" />
                                </div>
                                <dl className="mt-3 grid gap-x-6 gap-y-1 text-xs text-dgf-muted sm:grid-cols-4">
                                    <div>Ordre de service : {r.serviceOrderOn ? date(r.serviceOrderOn) : 'non saisi'}</div>
                                    <div>Fin contractuelle : {r.endOn ? date(r.endOn) : 'non calculable'}</div>
                                    <div>
                                        Avenants : {r.amendments.count}
                                        {r.amendments.amount !== null && ` · ${moneyShort(r.amendments.amount)} FCFA`}
                                        {r.amendments.reason && ` · ${r.amendments.reason}`}
                                    </div>
                                    <div>
                                        Avance {r.advance ? 'reçue' : 'non reçue'} · garanties {r.guarantees ? 'reçues' : 'non reçues'}
                                    </div>
                                    {r.reserves && (
                                        <div className="sm:col-span-4">
                                            Réserves : {r.reserves}
                                            {r.reservesLiftedOn ? ` (levées le ${date(r.reservesLiftedOn)})` : ' (non levées)'}
                                        </div>
                                    )}
                                </dl>
                                {canUpdate &&
                                    (editing === r.id ? (
                                        <Edit row={r} onClose={() => setEditing(null)} />
                                    ) : (
                                        <div className="mt-3 flex justify-end">
                                            <Btn variant="secondary" className="h-8 px-3 text-xs" onClick={() => setEditing(r.id)}>
                                                Mettre à jour l’exécution
                                            </Btn>
                                        </div>
                                    ))}
                            </section>
                        ))}
                    </div>
                </>
            )}
        </ModulePage>
    );
}

function Bar({ label, value, color, empty }: { label: string; value: number | null; color: string; empty: string }) {
    return (
        <div>
            <p className="flex justify-between text-xs">
                <span className="text-dgf-muted">{label}</span>
                <span className="dgf-num font-bold">{value === null ? '' : pct(value)}</span>
            </p>
            {value === null ? (
                <p className="mt-1 text-xs text-dgf-muted">{empty}</p>
            ) : (
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-white/10">
                    <span className={cn('block h-full rounded-full', color)} style={{ width: `${Math.min(value, 100)}%` }} />
                </span>
            )}
        </div>
    );
}

/** Physical progress against consumed delay: a contract under the diagonal is late. */
function Scatter({ rows }: { rows: Row[] }) {
    const points = rows.filter((r) => r.consumed !== null && r.physical !== null);
    if (points.length === 0) return null;
    return (
        <section className="dgf-panel p-5">
            <h2 className="dgf-eyebrow text-dgf-ink">Avancement physique / délai consommé</h2>
            <p className="mt-1 text-xs text-dgf-muted">Un marché sous la diagonale avance moins vite que le temps qui passe.</p>
            <svg viewBox="0 0 320 220" className="mt-3 w-full max-w-md" role="img" aria-label="Avancement physique en fonction du délai consommé">
                <line x1="40" y1="190" x2="300" y2="190" stroke="#D9D6CF" />
                <line x1="40" y1="190" x2="40" y2="20" stroke="#D9D6CF" />
                <line x1="40" y1="190" x2="300" y2="20" stroke="#27865B" strokeDasharray="4 4" />
                <text x="170" y="212" fontSize="9" textAnchor="middle" fill="#5F6B7C">
                    Délai consommé (%)
                </text>
                <text x="12" y="105" fontSize="9" textAnchor="middle" fill="#5F6B7C" transform="rotate(-90 12 105)">
                    Avancement physique (%)
                </text>
                {points.map((r) => {
                    const x = 40 + ((r.consumed ?? 0) / 100) * 260;
                    const y = 190 - ((r.physical ?? 0) / 100) * 170;
                    return (
                        <g key={r.id}>
                            <circle cx={x} cy={y} r="5" fill={r.late ? '#B42318' : '#E98735'}>
                                <title>
                                    {r.reference} : {pct(r.physical)} réalisés pour {pct(r.consumed)} du délai
                                </title>
                            </circle>
                            <text x={x + 7} y={y + 3} fontSize="8" fill="#273142">
                                {r.reference}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </section>
    );
}

function Edit({ row, onClose }: { row: Row; onClose: () => void }) {
    const form = useForm({
        service_order_on: row.serviceOrderOn ?? '',
        contract_days: row.contractDays === null ? '' : String(row.contractDays),
        physical_rate: row.physical === null ? '' : String(row.physical),
        paid_xof: row.paid === null ? '' : String(row.paid),
        amendments_count: String(row.amendments.count),
        amendments_xof: row.amendments.amount === null ? '' : String(row.amendments.amount),
        amendment_reason: row.amendments.reason ?? '',
        reserves: row.reserves ?? '',
        reserves_lifted_on: row.reservesLiftedOn ?? '',
        local_sme: row.localSme,
        advance_received: row.advance,
        guarantees_received: row.guarantees,
    });
    const text = [
        ['service_order_on', 'Ordre de service', 'date'],
        ['contract_days', 'Délai contractuel (jours)', 'number'],
        ['physical_rate', 'Avancement physique (%)', 'number'],
        ['paid_xof', 'Décomptes payés (FCFA)', 'number'],
        ['amendments_count', 'Nombre d’avenants', 'number'],
        ['amendments_xof', 'Montant des avenants (FCFA)', 'number'],
        ['amendment_reason', 'Motif des avenants', 'text'],
        ['reserves', 'Réserves à la réception', 'text'],
        ['reserves_lifted_on', 'Levée des réserves', 'date'],
    ] as const;
    return (
        <form
            className="mt-3 grid gap-3 border-t border-dgf-rule pt-3 md:grid-cols-3"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(`/marches/${row.id}/suivi`, { preserveScroll: true, onSuccess: onClose });
            }}
        >
            {text.map(([k, label, type]) => (
                <Field key={k} label={label} error={form.errors[k]}>
                    {(id) => <TextInput id={id} type={type} value={form.data[k]} onChange={(e) => form.setData(k, e.target.value)} />}
                </Field>
            ))}
            <div className="flex flex-wrap gap-4 text-sm md:col-span-3">
                {(
                    [
                        ['local_sme', 'PME locale'],
                        ['advance_received', 'Avance de démarrage reçue'],
                        ['guarantees_received', 'Garanties reçues'],
                    ] as const
                ).map(([k, label]) => (
                    <label key={k} className="flex items-center gap-2">
                        <input type="checkbox" checked={form.data[k]} onChange={(e) => form.setData(k, e.target.checked)} /> {label}
                    </label>
                ))}
            </div>
            <div className="flex justify-end gap-2 md:col-span-3">
                <Btn variant="secondary" type="button" onClick={onClose}>
                    Annuler
                </Btn>
                <Btn type="submit" busy={form.processing}>
                    Enregistrer
                </Btn>
            </div>
        </form>
    );
}
