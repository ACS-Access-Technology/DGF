import { confirmDialog } from '@/components/dgf/ask';
import { Btn, Field, SelectInput, TextInput } from '@/components/dgf/form';
import { Counter, ModulePage } from '@/components/dgf/module-page';
import { Empty, Tag } from '@/components/dgf/registre';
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
    gap: number | null;
    tone: Tone | null;
    amendments: { count: number; amount: number | null; reason: string | null };
    reserves: string | null;
    reservesLiftedOn: string | null;
    localSme: boolean;
    advance: boolean;
    guarantees: boolean;
    paid: number | null;
    blockages: Blockage[];
    visits: Visit[];
};
type Tone = 'vert' | 'orange' | 'rouge';
type Blockage = { id: number; kind: string; description: string; status: string; resolution: string | null; reporter: string | null; reportedOn: string; document: { id: number; title: string } | null };
type Visit = { id: number; object: string; startsOn: string; status: string; dseppp: boolean; report: string | null; photos: number[]; recommendations: string[] };
type Can = { canUpdate: boolean; canReport: boolean; canLift: boolean; canVisit: boolean };

/** Colour of a market: rouge = alert A08 (beyond the threshold), orange = works behind the delay, vert = on time. */
const TONES: Record<Tone, { label: string; tag: 'danger' | 'warn' | 'done'; ring: string; dot: string }> = {
    rouge: { label: 'Marché en retard', tag: 'danger', ring: 'ring-1 ring-dgf-danger/40', dot: '#B42318' },
    orange: { label: 'À surveiller', tag: 'warn', ring: 'ring-1 ring-[#E98735]/40', dot: '#E98735' },
    vert: { label: 'Dans les délais', tag: 'done', ring: '', dot: '#27865B' },
};
const area = 'w-full rounded-xl border border-[#E8E7E3] bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-white/5';

/** Exécuter: execution of the contracts, consumed delay against physical and financial progress (02 § 4, alert A08). */
export default function SuiviMarches({ threshold, rows, kinds, ...can }: { threshold: number | null; rows: Row[]; kinds: Record<string, string> } & Can) {
    const [editing, setEditing] = useState<number | null>(null);
    const [smeOnly, setSmeOnly] = useState(false);
    const late = rows.filter((r) => r.tone === 'rouge');
    const sme = rows.filter((r) => r.localSme && r.tone === 'rouge');
    const shown = smeOnly ? rows.filter((r) => r.localSme) : rows;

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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-dgf-muted">Classés du plus en retard au moins en retard (écart entre délai consommé et avancement physique).</p>
                        <div role="group" aria-label="Filtrer les marchés" className="flex gap-1">
                            {[false, true].map((v) => (
                                <Btn key={String(v)} variant={smeOnly === v ? 'primary' : 'secondary'} className="h-8 px-3 text-xs" aria-pressed={smeOnly === v} onClick={() => setSmeOnly(v)}>
                                    {v ? `PME locales (${rows.filter((r) => r.localSme).length})` : `Tous les marchés (${rows.length})`}
                                </Btn>
                            ))}
                        </div>
                    </div>
                    <div className="grid gap-3">
                        {shown.length === 0 && <Empty>Aucun marché de PME locale en exécution.</Empty>}
                        {shown.map((r) => (
                            <section key={r.id} className={cn('dgf-panel p-5', r.tone && TONES[r.tone].ring)}>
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
                                            {r.localSme ? ' · PME locale' : ' · hors PME locale'} · <span title={money(r.amount)}>{moneyShort(r.amount)} FCFA</span>
                                        </p>
                                    </div>
                                    {r.tone ? (
                                        <Tag tone={TONES[r.tone].tag}>
                                            {TONES[r.tone].label}
                                            {r.gap !== null && r.gap > 0 && ` · ${r.gap.toLocaleString('fr-FR')} points d’écart`}
                                        </Tag>
                                    ) : (
                                        <Tag>Avancement non calculable</Tag>
                                    )}
                                </div>
                                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                                    <Bar label="Délai consommé" value={r.consumed} color="bg-[#273142] dark:bg-white/70" empty="Non calculable : ordre de service ou délai contractuel non saisi" />
                                    <Bar label="Avancement physique" value={r.physical} color="bg-dgf-green" empty="Non renseigné : aucun attachement saisi" />
                                    <Bar label="Avancement financier" value={r.financial} color="bg-[#E98735]" empty="Non renseigné : aucun décompte payé" />
                                </div>
                                <dl className="mt-3 grid gap-x-6 gap-y-1 text-xs text-dgf-muted sm:grid-cols-4">
                                    <div>Début (ordre de service) : {r.serviceOrderOn ? date(r.serviceOrderOn) : 'non saisi'}</div>
                                    <div>Fin prévue : {r.endOn ? date(r.endOn) : 'non calculable'}</div>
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
                                <Blockages row={r} kinds={kinds} can={can} />
                                <Visits row={r} can={can} />
                                {can.canUpdate &&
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

/** Physical progress against consumed delay: the further right and low a point sits, the later the contract. */
function Scatter({ rows }: { rows: Row[] }) {
    const points = rows.filter((r) => r.consumed !== null && r.physical !== null);
    if (points.length === 0) return null;
    const W = 460;
    const H = 330;
    const L = 54;
    const R = 20;
    const T = 18;
    const B = 46;
    const x = (v: number) => L + (v / 100) * (W - L - R);
    const y = (v: number) => H - B - (v / 100) * (H - T - B);
    const ticks = [0, 25, 50, 75, 100];

    return (
        <section className="dgf-panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="dgf-eyebrow text-dgf-ink">Avancement physique / délai consommé</h2>
                    <p className="text-dgf-muted mt-1 max-w-xl text-sm">
                        Chaque point est un marché en exécution. Au-dessus de la diagonale, les travaux avancent au moins aussi vite que le temps
                        consommé ; en dessous, le marché prend du retard.
                    </p>
                </div>
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Légende">
                    {(['vert', 'orange', 'rouge'] as const).map((t) => (
                        <li key={t} className="flex items-center gap-1.5">
                            <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: TONES[t].dot }} />
                            {TONES[t].label}
                        </li>
                    ))}
                    <li className="flex items-center gap-1.5">
                        <span aria-hidden className="h-0.5 w-5 border-t-2 border-dashed border-[#27865B]" />
                        Référence : avancement = délai
                    </li>
                </ul>
            </div>
            <div className="mt-4 overflow-x-auto">
                <svg
                    viewBox={`0 0 ${W} ${H}`}
                    className="w-full min-w-[420px] max-w-3xl"
                    role="img"
                    aria-label={`Avancement physique en fonction du délai consommé pour ${points.length} marché(s)`}
                >
                    {/* late zone: below the reference diagonal */}
                    <polygon points={`${x(0)},${y(0)} ${x(100)},${y(0)} ${x(100)},${y(100)}`} className="fill-[#B42318] opacity-[0.06]" />
                    {ticks.map((t) => (
                        <g key={t}>
                            <line x1={x(t)} y1={y(0)} x2={x(t)} y2={y(100)} className="stroke-[#E8E7E3] dark:stroke-white/10" strokeWidth="1" />
                            <line x1={x(0)} y1={y(t)} x2={x(100)} y2={y(t)} className="stroke-[#E8E7E3] dark:stroke-white/10" strokeWidth="1" />
                            <text x={x(t)} y={H - B + 16} textAnchor="middle" fontSize="10" className="fill-[#5F6B7C] dark:fill-[#B3AA9E]">
                                {t} %
                            </text>
                            <text x={L - 10} y={y(t) + 3} textAnchor="end" fontSize="10" className="fill-[#5F6B7C] dark:fill-[#B3AA9E]">
                                {t} %
                            </text>
                        </g>
                    ))}
                    <line x1={x(0)} y1={y(0)} x2={x(100)} y2={y(100)} className="stroke-[#27865B]" strokeWidth="2" strokeDasharray="6 4" />
                    <text x={x(66)} y={y(70)} fontSize="10" textAnchor="middle" className="fill-[#1F6E4A] dark:fill-[#6FDC9F]" transform={`rotate(-38 ${x(66)} ${y(70)})`}>
                        Avancement attendu
                    </text>
                    <text x={(L + W - R) / 2} y={H - 8} textAnchor="middle" fontSize="11" fontWeight="600" className="fill-[#273142] dark:fill-[#F3EEE7]">
                        Délai consommé
                    </text>
                    <text x="14" y={(T + H - B) / 2} textAnchor="middle" fontSize="11" fontWeight="600" className="fill-[#273142] dark:fill-[#F3EEE7]" transform={`rotate(-90 14 ${(T + H - B) / 2})`}>
                        Avancement physique
                    </text>
                    {points.map((r) => {
                        const px = x(r.consumed ?? 0);
                        const py = y(r.physical ?? 0);
                        const right = px > W * 0.68;
                        return (
                            <g key={r.id}>
                                <circle cx={px} cy={py} r="6" fill={r.tone ? TONES[r.tone].dot : '#5F6B7C'} stroke="#FFFFFF" strokeWidth="2">
                                    <title>
                                        {r.reference} : {pct(r.physical)} réalisés pour {pct(r.consumed)} du délai
                                    </title>
                                </circle>
                                <text
                                    x={right ? px - 9 : px + 9}
                                    y={py + 3}
                                    textAnchor={right ? 'end' : 'start'}
                                    fontSize="9"
                                    fontWeight="600"
                                    className="fill-[#273142] dark:fill-[#F3EEE7]"
                                >
                                    {r.reference}
                                </text>
                            </g>
                        );
                    })}
                </svg>
            </div>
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

/** Blockages reported by the UGP (type, description, photo or document); the DSEPPP records how each one is lifted. */
function Blockages({ row, kinds, can }: { row: Row; kinds: Record<string, string>; can: Can }) {
    const [open, setOpen] = useState(false);
    const form = useForm<{ kind: string; description: string; file: File | null }>({ kind: Object.keys(kinds)[0], description: '', file: null });
    return (
        <div className="mt-3 border-t border-dgf-rule pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-dgf-ink">Blocages signalés ({row.blockages.filter((b) => b.status === 'signale').length} en cours)</h3>
                {can.canReport && !open && (
                    <Btn variant="danger" className="h-8 px-3 text-xs" onClick={() => setOpen(true)}>
                        Signaler un blocage
                    </Btn>
                )}
            </div>
            {row.blockages.map((b) => (
                <BlockageLine key={b.id} b={b} kinds={kinds} canLift={can.canLift} />
            ))}
            {open && (
                <form
                    className="mt-2 grid gap-3 md:grid-cols-3"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(`/marches/${row.id}/blocages`, {
                            preserveScroll: true,
                            forceFormData: true,
                            onSuccess: () => {
                                form.reset();
                                setOpen(false);
                            },
                        });
                    }}
                >
                    <Field label="Type de blocage" error={form.errors.kind}>
                        {(id) => (
                            <SelectInput id={id} value={form.data.kind} onChange={(e) => form.setData('kind', e.target.value)}>
                                {Object.entries(kinds).map(([k, l]) => (
                                    <option key={k} value={k}>
                                        {l}
                                    </option>
                                ))}
                            </SelectInput>
                        )}
                    </Field>
                    <Field label="Photo ou document" error={form.errors.file} hint="PDF, image ou document bureautique">
                        {(id) => <TextInput id={id} type="file" onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)} />}
                    </Field>
                    <Field label="Description" error={form.errors.description} className="md:col-span-3">
                        {(id) => <textarea id={id} rows={3} required value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} className={area} />}
                    </Field>
                    <p className="text-xs text-dgf-muted md:col-span-2">Le blocage est transmis aussitôt à la DSEPPP (chargé de portefeuille, Directeur, sous-direction).</p>
                    <div className="flex justify-end gap-2">
                        <Btn variant="secondary" type="button" onClick={() => setOpen(false)}>
                            Annuler
                        </Btn>
                        <Btn type="submit" busy={form.processing}>
                            Transmettre à la DSEPPP
                        </Btn>
                    </div>
                </form>
            )}
        </div>
    );
}

function BlockageLine({ b, kinds, canLift }: { b: Blockage; kinds: Record<string, string>; canLift: boolean }) {
    const form = useForm({ resolution: '' });
    const [lifting, setLifting] = useState(false);
    return (
        <div className="mt-2 rounded-xl bg-[#FAF9F6] p-3 text-xs dark:bg-white/5">
            <p className="flex flex-wrap items-center gap-2">
                <Tag tone={b.status === 'leve' ? 'done' : 'danger'}>{b.status === 'leve' ? 'Levé' : 'En cours'}</Tag>
                <b className="text-dgf-ink">{kinds[b.kind] ?? b.kind}</b>
                <span className="text-dgf-muted">
                    signalé le {date(b.reportedOn)}
                    {b.reporter && ` par ${b.reporter}`}
                </span>
                {b.document && (
                    <Link href={`/documents/${b.document.id}`} className="dgf-link">
                        Pièce jointe
                    </Link>
                )}
            </p>
            <p className="mt-1 text-dgf-ink">{b.description}</p>
            {b.resolution && <p className="mt-1 text-dgf-muted">Levée : {b.resolution}</p>}
            {canLift &&
                b.status === 'signale' &&
                (lifting ? (
                    <form
                        className="mt-2 flex flex-wrap items-end gap-2"
                        onSubmit={async (e) => {
                            e.preventDefault();
                            if (await confirmDialog({ title: 'Marquer ce blocage comme levé ?', message: 'L’alerte liée se fermera et la levée sera tracée.', confirmLabel: 'Lever le blocage', tone: 'green' }))
                                form.post(`/blocages/${b.id}/levee`, { preserveScroll: true });
                        }}
                    >
                        <Field label="Comment le blocage a été levé" error={form.errors.resolution} className="min-w-64 flex-1">
                            {(id) => <TextInput id={id} required value={form.data.resolution} onChange={(e) => form.setData('resolution', e.target.value)} />}
                        </Field>
                        <Btn type="submit" variant="green" busy={form.processing}>
                            Lever le blocage
                        </Btn>
                    </form>
                ) : (
                    <Btn variant="secondary" className="mt-2 h-8 px-3 text-xs" onClick={() => setLifting(true)}>
                        Lever le blocage
                    </Btn>
                ))}
        </div>
    );
}

/** Field visits on the market (also listed in the Missions module): programme, then report, photos and recommendations. */
function Visits({ row, can }: { row: Row; can: Can }) {
    const [open, setOpen] = useState(false);
    const form = useForm<{ starts_on: string; object: string; dseppp_associated: boolean }>({ starts_on: '', object: `Visite de terrain – ${row.reference}`, dseppp_associated: true });
    if (!can.canVisit && row.visits.length === 0) return null;
    return (
        <div className="mt-3 border-t border-dgf-rule pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-dgf-ink">Missions de terrain ({row.visits.length})</h3>
                {can.canVisit && !open && (
                    <Btn variant="secondary" className="h-8 px-3 text-xs" onClick={() => setOpen(true)}>
                        Programmer une visite
                    </Btn>
                )}
            </div>
            {row.visits.map((v) => (
                <VisitLine key={v.id} v={v} canVisit={can.canVisit} />
            ))}
            {open && (
                <form
                    className="mt-2 grid gap-3 md:grid-cols-3"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(`/marches/${row.id}/visites`, { preserveScroll: true, onSuccess: () => setOpen(false) });
                    }}
                >
                    <Field label="Objet" error={form.errors.object} className="md:col-span-2">
                        {(id) => <TextInput id={id} required value={form.data.object} onChange={(e) => form.setData('object', e.target.value)} />}
                    </Field>
                    <Field label="Date de la visite" error={form.errors.starts_on}>
                        {(id) => <TextInput id={id} type="date" required value={form.data.starts_on} onChange={(e) => form.setData('starts_on', e.target.value)} />}
                    </Field>
                    <label className="flex items-center gap-2 text-sm md:col-span-2">
                        <input type="checkbox" checked={form.data.dseppp_associated} onChange={(e) => form.setData('dseppp_associated', e.target.checked)} /> DSEPPP associée
                    </label>
                    <div className="flex justify-end gap-2">
                        <Btn variant="secondary" type="button" onClick={() => setOpen(false)}>
                            Annuler
                        </Btn>
                        <Btn type="submit" busy={form.processing}>
                            Programmer
                        </Btn>
                    </div>
                </form>
            )}
        </div>
    );
}

function VisitLine({ v, canVisit }: { v: Visit; canVisit: boolean }) {
    const [open, setOpen] = useState(false);
    const form = useForm<{ report: string; recommendations: string; photos: File[] }>({ report: '', recommendations: '', photos: [] });
    const done = v.status === 'realisee';
    return (
        <div className="mt-2 rounded-xl bg-[#FAF9F6] p-3 text-xs dark:bg-white/5">
            <p className="flex flex-wrap items-center gap-2">
                <Tag tone={done ? 'done' : 'progress'}>{done ? 'Réalisée' : 'Programmée'}</Tag>
                <b className="text-dgf-ink">{v.object}</b>
                <span className="text-dgf-muted">
                    le {date(v.startsOn)} · {v.dseppp ? 'DSEPPP associée' : 'sans la DSEPPP'}
                </span>
            </p>
            {v.report && <p className="mt-1 whitespace-pre-line text-dgf-ink">{v.report}</p>}
            {v.photos.length > 0 && (
                <p className="mt-1 flex flex-wrap gap-2">
                    {v.photos.map((id, i) => (
                        <Link key={id} href={`/documents/${id}`} className="dgf-link">
                            Photo {i + 1}
                        </Link>
                    ))}
                </p>
            )}
            {v.recommendations.length > 0 && (
                <ul className="mt-1 list-disc pl-5 text-dgf-ink">
                    {v.recommendations.map((r) => (
                        <li key={r}>{r}</li>
                    ))}
                </ul>
            )}
            {canVisit &&
                !done &&
                (open ? (
                    <form
                        className="mt-2 grid gap-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post(`/visites/${v.id}/compte-rendu`, { preserveScroll: true, forceFormData: true });
                        }}
                    >
                        <Field label="Compte rendu" error={form.errors.report}>
                            {(id) => <textarea id={id} rows={4} required value={form.data.report} onChange={(e) => form.setData('report', e.target.value)} className={area} />}
                        </Field>
                        <Field label="Recommandations (une par ligne)" error={form.errors.recommendations} hint="Chacune est suivie dans « Recommandations »">
                            {(id) => <textarea id={id} rows={3} value={form.data.recommendations} onChange={(e) => form.setData('recommendations', e.target.value)} className={area} />}
                        </Field>
                        <Field label="Photos" error={form.errors.photos} hint="Jusqu’à 10 images ou PDF">
                            {(id) => (
                                <TextInput id={id} type="file" multiple accept="image/png,image/jpeg,application/pdf" onChange={(e) => form.setData('photos', Array.from(e.target.files ?? []))} />
                            )}
                        </Field>
                        <div className="flex justify-end gap-2">
                            <Btn variant="secondary" type="button" onClick={() => setOpen(false)}>
                                Annuler
                            </Btn>
                            <Btn type="submit" busy={form.processing}>
                                Déposer le compte rendu
                            </Btn>
                        </div>
                    </form>
                ) : (
                    <Btn variant="secondary" className="mt-2 h-8 px-3 text-xs" onClick={() => setOpen(true)}>
                        Rédiger le compte rendu
                    </Btn>
                ))}
        </div>
    );
}
