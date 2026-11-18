import { Btn, btnLink, SelectInput, Tabs, TextInput } from '@/components/dgf/form';
import { CountUp } from '@/components/dgf/count-up';
import { DemoNotice, Empty, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, money, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router } from '@inertiajs/react';
import { BookOpen, ChevronRight, Download, Gauge, GitBranch, LineChart, Printer, Target, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';

type Values = Record<string, string | null>;
type Month = { period: string; disbursed: number; committed: number; planned: number; cumulativeRate: number | null };
type Cmp = { label: string; projects: number; envelope: number; financial: string | null; physical: number | null };
type Record_ = { id: number; kind: string; method: string | null; date: string; original: number; xof: number; rate: number; rate_date: string | null };
type Agreement = { id: number; reference: string; currency: string; amount: number; counterpart: boolean; envelope: number; disbursed: number; rate: number | null; deadline: string | null; project: { id: number; code: string; title: string }; records: Record_[] };
type Donor = { donor: string; envelope: number; disbursed: number; rate: number | null; agreements: Agreement[] };
type Indicator = { id: number; code: string; label: string; dimension: string; definition: string; formula: string; unit: string; periodicity: string; source: string; improvement: string; alert_threshold: string | null; calculable: boolean; history: { period: string; value: number }[] };
type Props = {
    period: string;
    portfolio: Values & { context: { envelope: string; disbursedPeriod: string; committedPeriod: string; plannedYear: string; projects: number } };
    heatmap: { id: number; code: string; title: string; status: string; values: Values }[];
    monthly: Month[];
    comparisons: { sector: Cmp[]; ministry: Cmp[] };
    drill: Donor[];
    repository: Indicator[];
    filters: Record<string, string | undefined>;
    options: { projects: { id: number; code: string }[]; programmes: { id: number; name: string }[]; donors: { id: number; label: string }[]; ministries: { id: number; label: string }[]; sectors: { id: number; label: string }[]; zones: { id: number; label: string }[]; statuses: Record<string, string> };
};
type TabKey = 'fin' | 'op' | 'drill' | 'repo';

const clean = (s: string | null | undefined) => (s ?? '—').replace(/\s*\((démonstration|fictif)\)|\s*—\s*(fictif|démonstration)$/gu, '');
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const monthLabel = (p: string) => `${MONTHS[Number(p.slice(5, 7)) - 1]} ${p.slice(2, 4)}`;

export default function Indicators(props: Props) {
    const { period, portfolio: P, filters } = props;
    const [tab, setTab] = useState<TabKey>('fin');
    const go = (next: Record<string, string | undefined>) => router.get('/indicateurs', { ...filters, ...next }, { preserveState: true, preserveScroll: true });
    const qs = new URLSearchParams(Object.fromEntries(Object.entries({ ...filters, period }).filter(([, v]) => v)) as Record<string, string>);
    const active = Object.entries(filters).filter(([k, v]) => v && k !== 'period').length;

    return (
        <AppLayout breadcrumbs={[{ title: 'Indicateurs', href: '/indicateurs' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={Gauge}
                    eyebrow="Module 05 · Indicateurs et tableaux de bord"
                    title="Performance du portefeuille"
                    meta={`Référentiel commun (Commission 2, Assinie) · ${P.context.projects} projet(s) · période ${monthLabel(period)}${active ? ` · ${active} filtre(s)` : ''}`}
                    actions={
                        <>
                            <Btn variant="secondary" icon={Printer} onClick={() => window.print()}>
                                PDF
                            </Btn>
                            <a href={`/indicateurs?${qs}&export=csv`} className={btnLink('secondary')}>
                                <Download className="size-4" /> Excel / CSV
                            </a>
                        </>
                    }
                />
                <DemoNotice />
                <FilterBar {...props} go={go} />
                <Tabs<TabKey>
                    label="Vues"
                    value={tab}
                    onChange={setTab}
                    tabs={[
                        { key: 'fin', label: 'Financier', icon: LineChart },
                        { key: 'op', label: 'Opérationnel', icon: Target },
                        { key: 'drill', label: 'Forage', icon: GitBranch, count: props.drill.length },
                        { key: 'repo', label: 'Référentiel', icon: BookOpen, count: props.repository.length },
                    ]}
                />
                {tab === 'fin' && <Financial {...props} />}
                {tab === 'op' && <Operational {...props} />}
                {tab === 'drill' && <Drill donors={props.drill} />}
                {tab === 'repo' && <Repository indicators={props.repository} />}
            </div>
        </AppLayout>
    );
}

function FilterBar({ filters, options, period, go }: Props & { go: (n: Record<string, string | undefined>) => void }) {
    const sel = (key: string, label: string, opts: { id: number | string; label: string }[]) => (
        <label key={key} className="grid min-w-0 gap-1 text-[0.7rem] font-semibold text-[#5F6B7C]">
            {label}
            <SelectInput value={filters[key] ?? ''} onChange={(e) => go({ [key]: e.target.value || undefined })} className="h-9 min-w-0 bg-white/90 text-xs">
                <option value="">Tous</option>
                {opts.map((o) => (
                    <option key={o.id} value={o.id}>
                        {clean(o.label)}
                    </option>
                ))}
            </SelectInput>
        </label>
    );
    return (
        <div className="grid gap-3 rounded-3xl bg-gradient-to-r from-[#FFF1E5] to-[#FFF8F1] p-4 ring-1 ring-[#F2D3B4] sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-[minmax(0,1.4fr)_repeat(7,minmax(0,1fr))_auto]">
            <label className="grid min-w-0 gap-1 text-[0.7rem] font-semibold text-[#5F6B7C]">
                Période
                <TextInput type="month" value={period} onChange={(e) => e.target.value && go({ period: e.target.value })} className="h-9 min-w-0 bg-white/90 text-xs" />
            </label>
            {sel('project_id', 'Projet', options.projects.map((p) => ({ id: p.id, label: p.code })))}
            {sel('programme_id', 'Programme', options.programmes.map((p) => ({ id: p.id, label: p.name })))}
            {sel('donor_id', 'Bailleur', options.donors)}
            {sel('ministry_id', 'Ministère', options.ministries)}
            {sel('sector_id', 'Secteur', options.sectors)}
            {sel('status', 'Statut', Object.entries(options.statuses).map(([id, label]) => ({ id, label })))}
            {sel('zone_id', 'Zone', options.zones)}
            <div className="flex items-end">
                <Btn variant="ghost" icon={X} className="h-9 w-full" onClick={() => router.get('/indicateurs', { period })}>
                    Effacer
                </Btn>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ Financial view */

function Financial({ portfolio: P, monthly, comparisons }: Props) {
    const [by, setBy] = useState<'sector' | 'ministry'>('sector');
    return (
        <div className="grid gap-5">
            <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
                <GaugeCard code="IND-01" label="Taux de décaissement périodique" value={P['IND-01']} note={`${moneyShort(P.context.disbursedPeriod)} décaissés / prévu PTBA mensuel`} />
                <GaugeCard code="IND-02" label="Taux d’engagement périodique" value={P['IND-02']} note={`${moneyShort(P.context.committedPeriod)} engagés sur le reste à décaisser`} />
                <GaugeCard code="IND-03" label="Taux de décaissement cumulé" value={P['IND-03']} note="décaissé / financement (avenants inclus)" threshold={25} />
                <AmountCard code="IND-04" label="Montant total décaissé" value={P['IND-04']} tone="orange" />
                <AmountCard code="IND-05" label="Montant restant à décaisser" value={P['IND-05']} tone="green" />
            </div>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <Card title="Prévu PTBA et réalisé, par mois" hint="FCFA · prévu = PTBA annuel réparti uniformément (le profil mensuel du PTBA n’est pas saisi)">
                    <PlannedActual months={monthly} />
                </Card>
                <Card title="Courbe d’exécution financière" hint="taux de décaissement cumulé, fin de mois">
                    <Curve months={monthly} />
                </Card>
            </div>
            <Card
                title="Comparaison financière et physique"
                hint="cliquer sur un onglet pour changer de regroupement"
                aside={
                    <div className="flex rounded-[15px] bg-white p-1 ring-1 ring-[#E8E7E3]">
                        {(['sector', 'ministry'] as const).map((k) => (
                            <button key={k} type="button" onClick={() => setBy(k)} className={cn('px-3 py-1 text-xs font-semibold', by === k ? 'bg-[#FFF1E5] text-[#9C5118]' : 'text-dgf-muted')}>
                                {k === 'sector' ? 'Secteurs' : 'Ministères'}
                            </button>
                        ))}
                    </div>
                }
            >
                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {comparisons[by].map((c) => (
                        <li key={c.label} className="min-w-0 rounded-2xl bg-white p-3 ring-1 ring-[#EFEEEA]">
                            <p className="flex items-baseline justify-between gap-2 text-sm">
                                <span className="min-w-0 truncate font-semibold" title={c.label}>
                                    {clean(c.label)}
                                </span>
                                <span className="shrink-0 text-xs text-dgf-muted">
                                    {c.projects} proj. · {moneyShort(c.envelope)}
                                </span>
                            </p>
                            <Meter label="Financier" value={c.financial === null ? null : Number(c.financial)} color="bg-gradient-to-r from-[#E98735] to-[#F19A50]" />
                            <Meter label="Physique" value={c.physical} color="bg-gradient-to-r from-[#27865B] to-[#4FA67B]" />
                        </li>
                    ))}
                </ul>
            </Card>
        </div>
    );
}

function GaugeCard({ code, label, value, note, threshold }: { code: string; label: string; value: string | null; note: string; threshold?: number }) {
    const v = value === null ? null : Math.max(0, Math.min(Number(value), 100));
    const below = threshold !== undefined && v !== null && v < threshold;
    const arc = (pctv: number) => {
        const a = Math.PI * (1 - pctv / 100);
        return `${50 + 40 * Math.cos(a)} ${50 - 40 * Math.sin(a)}`;
    };
    return (
        <div className="flex min-w-0 flex-col rounded-3xl bg-gradient-to-b from-[#FFF6EE] to-white p-4 ring-1 ring-[#F2D3B4]">
            <p className="font-mono text-[0.65rem] font-bold text-[#9C5118]">{code}</p>
            <p className="text-sm leading-snug font-semibold break-words">{label}</p>
            <svg viewBox="0 0 100 58" className="mx-auto mt-2 w-36" role="img" aria-label={`${label} : ${pct(value, 1)}`}>
                <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="#F1EFEA" strokeWidth="10" strokeLinecap="round" />
                {v !== null && v > 0 && <path d={`M10 50 A40 40 0 0 1 ${arc(v)}`} fill="none" stroke={below ? '#B42318' : '#E98735'} strokeWidth="10" strokeLinecap="round" />}
                {threshold !== undefined && <circle cx={arc(threshold).split(' ')[0]} cy={arc(threshold).split(' ')[1]} r="2.6" fill="#273142" />}
                <text x="50" y="48" textAnchor="middle" fontSize="15" fontWeight="700" fill="currentColor">
                    {value === null ? '—' : <CountUp svg value={`${String(Math.round(Number(value) * 10) / 10).replace('.', ',')} %`} />}
                </text>
            </svg>
            <p className="mt-1 text-xs break-words text-dgf-muted">{note}</p>
            {below && <p className="mt-1 text-xs font-semibold text-dgf-danger">Sous le seuil d’alerte ({threshold} %)</p>}
        </div>
    );
}

function AmountCard({ code, label, value, tone }: { code: string; label: string; value: string | null; tone: 'orange' | 'green' }) {
    return (
        <div className={cn('flex min-w-0 flex-col justify-between rounded-3xl p-4 ring-1', tone === 'orange' ? 'bg-gradient-to-br from-[#F19A50] to-[#E98735] ring-[#E98735]' : 'bg-gradient-to-br from-[#EAF5EE] to-[#D9EDE2] ring-[#CFE6D9]')}>
            <div>
                <p className={cn('font-mono text-[0.65rem] font-bold', tone === 'orange' ? 'text-[#273142]/70' : 'text-[#1F6E4A]')}>{code}</p>
                <p className="text-sm leading-snug font-semibold break-words text-[#273142]">{label}</p>
            </div>
            <p className="dgf-num mt-3 font-serif text-[1.7rem] leading-none font-bold break-words text-[#273142]">
                <CountUp value={moneyShort(value)} /> <span className="text-xs font-medium">FCFA</span>
            </p>
            <p className="mt-1 text-xs text-[#273142]/70" title={money(value)}>
                {money(value)}
            </p>
        </div>
    );
}

function PlannedActual({ months }: { months: Month[] }) {
    const max = Math.max(...months.flatMap((m) => [m.planned, m.disbursed, m.committed]), 1);
    return (
        <div>
            <div className="flex h-48 items-end gap-1.5" role="img" aria-label="Prévu, engagé et décaissé par mois">
                {months.map((m) => (
                    <div key={m.period} className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-0.5">
                        <span className="w-1/3 rounded-t-md border border-dashed border-[#C9681E] bg-[#FFF1E5]" style={{ height: `${(m.planned / max) * 100}%` }} />
                        <span className="w-1/3 rounded-t-md bg-[#F19A50]/70" style={{ height: `${(m.committed / max) * 100}%` }} />
                        <span className="w-1/3 rounded-t-md bg-[#E98735]" style={{ height: `${(m.disbursed / max) * 100}%` }} />
                        <span className="pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-lg bg-[#273142] px-2 py-1 text-[0.68rem] whitespace-nowrap text-white group-hover:block">
                            {monthLabel(m.period)} · prévu {moneyShort(m.planned)} · engagé {moneyShort(m.committed)} · décaissé {moneyShort(m.disbursed)}
                        </span>
                    </div>
                ))}
            </div>
            <div className="mt-1 flex gap-1.5 border-t border-[#E8E7E3] pt-1">
                {months.map((m) => (
                    <span key={m.period} className="min-w-0 flex-1 truncate text-center text-[0.6rem] text-dgf-muted">
                        {monthLabel(m.period)}
                    </span>
                ))}
            </div>
            <Legend items={[['border border-dashed border-[#C9681E] bg-[#FFF1E5]', 'Prévu (PTBA)'], ['bg-[#F19A50]/70', 'Engagé'], ['bg-[#E98735]', 'Décaissé']]} />
        </div>
    );
}

function Curve({ months }: { months: Month[] }) {
    const pts = months.map((m, i) => ({ x: 8 + (i / Math.max(months.length - 1, 1)) * 284, y: m.cumulativeRate === null ? null : 130 - (Math.min(m.cumulativeRate, 100) / 100) * 115, m }));
    const valid = pts.filter((p) => p.y !== null) as { x: number; y: number; m: Month }[];
    const line = valid.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
    if (!valid.length) return <Empty>Aucune donnée.</Empty>;
    return (
        <svg viewBox="0 0 300 150" className="w-full" role="img" aria-label="Taux de décaissement cumulé par mois">
            {[0, 25, 50, 75, 100].map((g) => (
                <g key={g}>
                    <line x1="8" x2="292" y1={130 - (g / 100) * 115} y2={130 - (g / 100) * 115} stroke="#EFEEEA" />
                    <text x="292" y={127 - (g / 100) * 115} textAnchor="end" fontSize="7" fill="#8A93A3">
                        {g} %
                    </text>
                </g>
            ))}
            <path d={`${line} L${valid.at(-1)!.x} 130 L${valid[0].x} 130 Z`} fill="#E98735" fillOpacity="0.12" />
            <path d={line} fill="none" stroke="#E98735" strokeWidth="2.2" strokeLinejoin="round" />
            {valid.map((p) => (
                <circle key={p.m.period} cx={p.x} cy={p.y} r="3" fill="#FFFFFF" stroke="#E98735" strokeWidth="1.6">
                    <title>
                        {monthLabel(p.m.period)} : {pct(p.m.cumulativeRate, 1)}
                    </title>
                </circle>
            ))}
            <text x={valid.at(-1)!.x} y={valid.at(-1)!.y - 7} textAnchor="end" fontSize="9" fontWeight="700" fill="#9C5118">
                {pct(valid.at(-1)!.m.cumulativeRate, 1)}
            </text>
            <text x="8" y="145" fontSize="7" fill="#8A93A3">
                {monthLabel(months[0].period)}
            </text>
            <text x="292" y="145" fontSize="7" textAnchor="end" fill="#8A93A3">
                {monthLabel(months.at(-1)!.period)}
            </text>
        </svg>
    );
}

/* ------------------------------------------------------------------ Operational view */

const HEAT = [
    { code: 'IND-01', label: 'Décaiss. période', unit: '%' },
    { code: 'IND-03', label: 'Décaiss. cumulé', unit: '%' },
    { code: 'IND-07', label: 'Recommandations', unit: '%' },
    { code: 'IND-08', label: 'Cadre logique', unit: '%' },
    { code: 'IND-09', label: 'Mise en vigueur', unit: 'j' },
];
const heat = (code: string, v: string | null) => {
    if (v === null) return 'bg-[#F4F3F0] text-[#A3A099]';
    const n = Number(v);
    if (code === 'IND-09') return n > 180 ? 'bg-[#F7C9C3] text-[#7A1A12]' : n > 90 ? 'bg-[#FBD9B0] text-[#6B3A0E]' : 'bg-[#CFE9DA] text-[#1F4E35]';
    return n < 25 ? 'bg-[#F7C9C3] text-[#7A1A12]' : n < 50 ? 'bg-[#FBD9B0] text-[#6B3A0E]' : n < 75 ? 'bg-[#FFEBDA] text-[#6B3A0E]' : 'bg-[#CFE9DA] text-[#1F4E35]';
};

function Operational({ portfolio: P, heatmap }: Props) {
    return (
        <div className="grid gap-5">
            <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
                <Pending code="IND-06" label="Taux d’exécution physique du PTBA" reason="Moyenne pondérée : la pondération des activités n’est pas fixée par le CDC (question Q10)." />
                <GaugeCard code="IND-07" label="Mise en œuvre des recommandations des PTF" value={P['IND-07']} note="recommandations réalisées / formulées" />
                <GaugeCard code="IND-08" label="Réalisation des indicateurs du cadre logique" value={P['IND-08']} note="indicateurs atteints / ensemble" />
                <div className="flex min-w-0 flex-col rounded-3xl bg-gradient-to-br from-[#EAF5EE] to-white p-4 ring-1 ring-[#CFE6D9]">
                    <p className="font-mono text-[0.65rem] font-bold text-[#1F6E4A]">IND-09</p>
                    <p className="text-sm leading-snug font-semibold">Délai de mise en vigueur</p>
                    <p className="dgf-num mt-4 font-serif text-4xl font-bold text-[#273142]">
                        <CountUp value={P['IND-09'] ?? '—'} /> <span className="text-sm font-medium text-dgf-muted">jours</span>
                    </p>
                    <p className="mt-auto text-xs text-dgf-muted">moyenne des conventions : mise en vigueur − signature</p>
                </div>
                <Pending code="IND-10" label="Durée du projet" reason="Méthode « à préciser » dans le CDC : durée prévue, effective ou taux de glissement (question Q11)." />
            </div>
            <Card title="Carte de chaleur des projets" hint="rouge < 25 % · orange < 50 % · clair < 75 % · vert ≥ 75 % (délai : vert ≤ 90 j)">
                {heatmap.length === 0 ? (
                    <Empty>Aucun projet pour ces filtres.</Empty>
                ) : (
                    <div className="-mx-5 overflow-x-auto px-5">
                        <table className="w-full min-w-[720px] border-separate border-spacing-1 text-sm">
                            <thead>
                                <tr className="text-left text-[0.66rem] tracking-wide text-dgf-muted uppercase">
                                    <th className="px-2 py-1">Projet</th>
                                    {HEAT.map((h) => (
                                        <th key={h.code} className="px-2 py-1 text-center">
                                            <span className="block font-mono">{h.code}</span>
                                            <span className="font-normal normal-case">{h.label}</span>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {heatmap.map((r) => (
                                    <tr key={r.id}>
                                        <td className="max-w-64 rounded-xl bg-white px-2 py-1.5 ring-1 ring-[#EFEEEA]">
                                            <Link href={`/projets/${r.id}`} className="block hover:text-[#9C5118]">
                                                <span className="font-mono text-xs font-bold">{r.code}</span>
                                                <span className="block truncate text-xs text-dgf-muted" title={r.title}>
                                                    {clean(r.title)}
                                                </span>
                                            </Link>
                                        </td>
                                        {HEAT.map((h) => (
                                            <td key={h.code} className={cn('dgf-num rounded-xl px-2 py-1.5 text-center text-xs font-bold', heat(h.code, r.values[h.code]))} title={`${r.code} · ${h.label} : ${r.values[h.code] ?? "non calculé"}`}>
                                                {r.values[h.code] === null ? '—' : h.unit === 'j' ? `${r.values[h.code]} j` : Number(r.values[h.code]) > 999 ? '> 999 %' : pct(r.values[h.code])}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    );
}

function Pending({ code, label, reason }: { code: string; label: string; reason: string }) {
    return (
        <div className="flex min-w-0 flex-col rounded-3xl border-2 border-dashed border-[#E3C9A8] bg-[#FFFCF8] p-4">
            <p className="font-mono text-[0.65rem] font-bold text-[#9C5118]">{code}</p>
            <p className="text-sm leading-snug font-semibold break-words">{label}</p>
            <p className="mt-3 inline-flex self-start rounded-full bg-dgf-warn-soft px-2.5 py-0.5 text-xs font-bold text-dgf-warn">Méthode à arbitrer</p>
            <p className="mt-2 text-xs break-words text-dgf-muted">{reason}</p>
        </div>
    );
}

/* ------------------------------------------------------------------ Drill-down */

function Drill({ donors }: { donors: Donor[] }) {
    const [donor, setDonor] = useState<string | null>(donors[0]?.donor ?? null);
    const [agreement, setAgreement] = useState<number | null>(null);
    const d = donors.find((x) => x.donor === donor);
    const a = d?.agreements.find((x) => x.id === agreement);
    if (!donors.length) return <Empty>Aucune convention pour ces filtres.</Empty>;
    return (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.4fr)]">
            <Column title="1 · Bailleur" hint="taux de décaissement cumulé">
                {donors.map((x) => (
                    <Step key={x.donor} active={x.donor === donor} onClick={() => { setDonor(x.donor); setAgreement(null); }} title={clean(x.donor)} meta={`${moneyShort(x.envelope)} FCFA · ${x.agreements.length} convention(s)`} value={x.rate} />
                ))}
            </Column>
            <Column title="2 · Conventions" hint={d ? clean(d.donor) : ''}>
                {d?.agreements.map((x) => (
                    <Step key={x.id} active={x.id === agreement} onClick={() => setAgreement(x.id)} title={x.reference} meta={`${x.project.code} · ${x.amount.toLocaleString('fr-FR')} ${x.currency}${x.counterpart ? ' · contrepartie' : ''}`} value={x.rate} />
                ))}
            </Column>
            <Column title="3 · Projet et décaissements" hint={a ? a.reference : 'choisir une convention'}>
                {!a ? (
                    <Empty>Sélectionnez une convention.</Empty>
                ) : (
                    <div className="grid gap-3">
                        <Link href={`/projets/${a.project.id}`} className="block rounded-2xl bg-white p-3 ring-1 ring-[#F2D3B4] hover:ring-[#E98735]">
                            <span className="font-mono text-xs font-bold text-[#9C5118]">{a.project.code}</span>
                            <span className="block text-sm font-semibold break-words">{clean(a.project.title)}</span>
                            <span className="text-xs text-dgf-muted">
                                Enveloppe {moneyShort(a.envelope)} FCFA · décaissé {pct(a.rate, 1)} · limite {date(a.deadline)} → ouvrir la fiche
                            </span>
                        </Link>
                        {a.records.length === 0 ? (
                            <Empty>Aucun mouvement enregistré.</Empty>
                        ) : (
                            <ul className="grid gap-1.5">
                                {a.records.map((r) => (
                                    <li key={r.id} className="grid grid-cols-[5.6rem_minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-[#EFEEEA]">
                                        <span className="dgf-num text-dgf-muted">{date(r.date)}</span>
                                        <span className="min-w-0 break-words">
                                            <b className={r.kind === 'disbursement' ? 'text-[#1F6E4A]' : 'text-[#9C5118]'}>{r.kind === 'disbursement' ? 'Décaissement' : 'Engagement'}</b> · {r.method?.replace('_', ' ') ?? '—'}
                                            <span className="block text-dgf-muted">
                                                {r.original.toLocaleString('fr-FR')} {a.currency} au taux {r.rate.toLocaleString('fr-FR')} du {date(r.rate_date)}
                                            </span>
                                        </span>
                                        <span className="dgf-num font-semibold">{moneyShort(r.xof)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}
            </Column>
        </div>
    );
}

function Column({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
    return (
        <section className="flex min-w-0 flex-col gap-2 rounded-3xl bg-[#FAF6F0] p-4 ring-1 ring-[#EFE6DA]">
            <p className="text-sm font-bold">{title}</p>
            {hint && <p className="-mt-1.5 truncate text-xs text-dgf-muted">{hint}</p>}
            {children}
        </section>
    );
}

function Step({ active, onClick, title, meta, value }: { active: boolean; onClick: () => void; title: string; meta: string; value: number | null }) {
    return (
        <button type="button" onClick={onClick} aria-pressed={active} className={cn('flex w-full min-w-0 items-center gap-3 rounded-2xl p-3 text-left transition', active ? 'bg-white shadow-sm ring-2 ring-[#E98735]' : 'bg-white/70 hover:bg-white')}>
            <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold break-words">{title}</span>
                <span className="block text-xs break-words text-dgf-muted">{meta}</span>
                <span className="mt-1.5 block h-1.5 rounded-full bg-[#F1EFEA]">
                    <span className="block h-full rounded-full bg-[#E98735]" style={{ width: `${Math.min(value ?? 0, 100)}%` }} />
                </span>
            </span>
            <span className="dgf-num shrink-0 text-xs font-bold">{pct(value)}</span>
            <ChevronRight className="size-4 shrink-0 text-dgf-muted" />
        </button>
    );
}

/* ------------------------------------------------------------------ Repository */

function Repository({ indicators }: { indicators: Indicator[] }) {
    return (
        <div className="grid gap-4 md:grid-cols-2">
            {indicators.map((i) => (
                <article key={i.id} className={cn('flex min-w-0 flex-col gap-2 rounded-3xl p-5 ring-1', i.dimension === 'Financier' ? 'bg-gradient-to-br from-[#FFF6EE] to-white ring-[#F2D3B4]' : 'bg-gradient-to-br from-[#EEF6F1] to-white ring-[#CFE6D9]')}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#9C5118]">{i.code}</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[0.68rem] font-semibold">{i.dimension}</span>
                    </div>
                    <p className="font-semibold break-words">{i.label}</p>
                    <p className="rounded-xl bg-white/80 px-3 py-2 font-mono text-xs break-words">{i.formula}</p>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:grid-cols-4">
                        <div><dt className="text-dgf-muted">Unité</dt><dd className="font-semibold">{i.unit}</dd></div>
                        <div><dt className="text-dgf-muted">Périodicité</dt><dd className="font-semibold">{i.periodicity}</dd></div>
                        <div><dt className="text-dgf-muted">Sens</dt><dd className="font-semibold">{i.improvement}</dd></div>
                        <div><dt className="text-dgf-muted">Seuil d’alerte</dt><dd className="font-semibold">{i.alert_threshold === null ? '—' : `${Number(i.alert_threshold).toLocaleString('fr-FR')} ${i.unit === '%' ? '%' : ''}`}</dd></div>
                    </dl>
                    {!i.calculable ? (
                        <p className="text-xs font-semibold text-dgf-warn">Non calculé : méthode à arbitrer.</p>
                    ) : i.history.length < 2 ? (
                        <p className="text-xs text-dgf-muted">Historique en cours de constitution ({i.history.length} période).</p>
                    ) : (
                        <Spark history={i.history} unit={i.unit} />
                    )}
                </article>
            ))}
        </div>
    );
}

function Spark({ history, unit }: { history: { period: string; value: number }[]; unit: string }) {
    const max = Math.max(...history.map((h) => h.value), 1);
    const min = Math.min(...history.map((h) => h.value), 0);
    const x = (i: number) => (i / (history.length - 1)) * 196 + 2;
    const y = (v: number) => 36 - ((v - min) / (max - min || 1)) * 32;
    return (
        <div className="flex items-center gap-3">
            <svg viewBox="0 0 200 40" className="h-10 flex-1" role="img" aria-label="Historique par période">
                <path d={history.map((h, i) => `${i ? 'L' : 'M'}${x(i)} ${y(h.value)}`).join(' ')} fill="none" stroke="#E98735" strokeWidth="2" />
                {history.map((h, i) => (
                    <circle key={h.period} cx={x(i)} cy={y(h.value)} r="2" fill="#E98735">
                        <title>{`${monthLabel(h.period)} : ${unit === 'devise' ? moneyShort(h.value) : h.value}`}</title>
                    </circle>
                ))}
            </svg>
            <span className="text-xs text-dgf-muted">{history.length} périodes</span>
        </div>
    );
}

/* ------------------------------------------------------------------ shared bits */

function Card({ title, hint, aside, children }: { title: string; hint?: string; aside?: ReactNode; children: ReactNode }) {
    return (
        <section className="min-w-0 rounded-3xl bg-[#FAF6F0] p-5 ring-1 ring-[#EFE6DA]">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h2 className="text-sm font-bold">{title}</h2>
                    {hint && <p className="text-xs break-words text-dgf-muted">{hint}</p>}
                </div>
                {aside}
            </div>
            {children}
        </section>
    );
}

function Meter({ label, value, color }: { label: string; value: number | null; color: string }) {
    return (
        <div className="mt-2 grid grid-cols-[4.5rem_minmax(0,1fr)_3rem] items-center gap-2 text-xs">
            <span className="text-dgf-muted">{label}</span>
            <span className="h-2 rounded-full bg-[#F1EFEA]">
                <span className={cn('block h-full rounded-full', color)} style={{ width: `${Math.min(value ?? 0, 100)}%` }} />
            </span>
            <span className="dgf-num text-right font-semibold">{pct(value)}</span>
        </div>
    );
}

function Legend({ items }: { items: [string, string][] }) {
    return (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-dgf-muted">
            {items.map(([cls, label]) => (
                <li key={label} className="flex items-center gap-1.5">
                    <span aria-hidden className={cn('size-2.5 rounded-sm', cls)} />
                    {label}
                </li>
            ))}
        </ul>
    );
}

