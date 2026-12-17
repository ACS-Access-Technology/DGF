import { CountUp } from '@/components/dgf/count-up';
import { TextInput } from '@/components/dgf/form';
import { Empty, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { money, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { router, usePoll } from '@inertiajs/react';
import { Download, FileText, Gauge } from 'lucide-react';
import { type ReactNode } from 'react';

type Values = Record<string, string | null>;
type Month = { period: string; disbursed: number; committed: number; planned: number; cumulativeRate: number | null };
type Props = {
    period: string;
    asOf: string;
    simulated: boolean;
    compare: { period: string; disbursed: string; 'IND-01': string | null; 'IND-06': string | null } | null;
    portfolio: Values & { context: { envelope: string; disbursedPeriod: string; committedPeriod: string; plannedYear: string; projects: number } };
    heatmap: { id: number; code: string; title: string; status: string; values: Values }[];
    monthly: Month[];
};

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const monthLabel = (p: string) => `${MONTHS[Number(p.slice(5, 7)) - 1]} ${p.slice(2, 4)}`;
const FULL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** « novembre 2026 » or « année 2026 ». */
const periodLabel = (p: string) => (p.length === 4 ? `année ${p}` : `${FULL[Number(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}`);

export default function Indicators({ period, asOf, simulated, compare, portfolio: P, monthly }: Props) {
    const yearly = period.length === 4;
    // live figures: a change saved by another account shows up here within 30 s (paused while the tab is hidden)
    usePoll(30000, { only: ['asOf', 'compare', 'portfolio', 'monthly', 'heatmap'] });
    const go = (next: string) => router.get('/indicateurs', { period: next }, { preserveScroll: true });
    const label = periodLabel(period);
    const cumul = `cumul au ${asOf}`;
    return (
        <AppLayout breadcrumbs={[{ title: 'Indicateurs', href: '/indicateurs' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
                <PageHead
                    icon={Gauge}
                    eyebrow="Tableau de bord et indicateurs"
                    title="Indicateurs"
                    meta={`Référentiel commun des projets · ${P.context.projects} projet(s)`}
                />

                <section className="dgf-panel flex flex-col gap-3 px-4 py-3">
                    <h2 className="dgf-eyebrow text-dgf-ink">Période</h2>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex h-10 items-center gap-1 rounded-[5px] bg-[#F7F6F2] p-1 dark:bg-white/5" role="group" aria-label="Période">
                            {(['mois', 'annee'] as const).map((g) => (
                                <button
                                    key={g}
                                    type="button"
                                    aria-pressed={(g === 'annee') === yearly}
                                    onClick={() =>
                                        go(
                                            g === 'annee'
                                                ? period.slice(0, 4)
                                                : period.length === 4
                                                  ? `${period}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
                                                  : period,
                                        )
                                    }
                                    className={cn('h-8 rounded-[5px] px-3 text-sm font-semibold', (g === 'annee') === yearly ? 'bg-[#E98735] text-[#273142]' : 'text-dgf-muted')}
                                >
                                    {g === 'mois' ? 'Mois' : 'Année'}
                                </button>
                            ))}
                        </div>
                        {yearly ? (
                            <select
                                aria-label="Année"
                                value={period}
                                onChange={(e) => go(e.target.value)}
                                className="border-dgf-line text-dgf-ink h-10 rounded-[5px] border bg-white px-3 text-sm dark:bg-white/5"
                            >
                                {Array.from(new Set(['2025', '2026', ...Array.from({ length: 6 }, (_, i) => String(new Date().getFullYear() - 4 + i))]))
                                    .sort()
                                    .map((y) => (
                                        <option key={y}>{y}</option>
                                    ))}
                            </select>
                        ) : (
                            <TextInput type="month" aria-label="Mois" value={period} onChange={(e) => e.target.value && go(e.target.value)} className="h-10 w-44" />
                        )}
                        {['2025', '2026'].map((year) => (
                            <button
                                key={year}
                                type="button"
                                aria-pressed={period.startsWith(year)}
                                onClick={() => go(year)}
                                className={cn(
                                    'h-10 rounded-[5px] px-3 text-sm font-bold',
                                    period.startsWith(year) ? 'bg-[#E98735] text-[#273142]' : 'text-dgf-ink bg-white ring-1 ring-[#DFE2E7] dark:bg-white/5',
                                )}
                            >
                                {year}
                            </button>
                        ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-dgf-ink text-sm font-semibold">{label}</span>
                        <a href={`/indicateurs?period=${period}&export=csv`} className="dgf-btn ml-auto h-10 bg-white px-3 text-sm ring-1 ring-[#DFE2E7] dark:bg-white/5">
                            <Download className="size-4" /> Exporter
                        </a>
                        <a href={`/indicateurs?period=${period}&export=rapport`} target="_blank" rel="noopener" className="dgf-btn h-10 px-3 text-sm">
                            <FileText className="size-4" /> Rapport harmonisé (PDF)
                        </a>
                    </div>
                    {(simulated || compare) && (
                        <p className="text-xs">
                            {simulated && <b className="text-dgf-orange-ink">Données simulées. </b>}
                            {compare && (
                                <span className="text-dgf-muted">
                                    Comparaison {compare.period} : décaissé {moneyShort(compare.disbursed)} · IND-01 {pct(compare['IND-01'])} · IND-06 {pct(compare['IND-06'])}
                                </span>
                            )}
                        </p>
                    )}
                </section>

                {/* the ten common indicators, in the order and wording of the DGF presentation: five financial, five operational */}
                <section aria-labelledby="dim-fin" className="grid gap-3">
                    <h2 id="dim-fin" className="dgf-eyebrow">Dimension financière</h2>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                        <GaugeCard code="IND-01" label="1. Taux de décaissement périodique" when={label} value={P['IND-01']} note={`${moneyShort(P.context.disbursedPeriod)} décaissés / prévu PTBA de la période`} />
                        <GaugeCard code="IND-02" label="2. Taux d’engagement périodique" when={label} value={P['IND-02']} note={`${moneyShort(P.context.committedPeriod)} engagés sur le reste à décaisser`} />
                        <GaugeCard code="IND-03" label="3. Taux de décaissement cumulé" when={cumul} value={P['IND-03']} note="décaissé / financement, avenants inclus" threshold={25} />
                        <AmountCard code="IND-04" label="4. Montant total décaissé" when={cumul} value={P['IND-04']} tone="orange" />
                        <AmountCard code="IND-05" label="5. Montant restant à décaisser" when={cumul} value={P['IND-05']} tone="green" />
                    </div>
                </section>
                <section aria-labelledby="dim-ope" className="grid gap-3">
                    <h2 id="dim-ope" className="dgf-eyebrow">Dimension opérationnelle</h2>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                        <GaugeCard code="IND-06" label="1. Taux d’exécution physique du PTBA" when={`PTBA ${period.slice(0, 4)}`} value={P['IND-06']} note="moyenne pondérée des activités par leur montant prévu · méthode à valider DSEPPP" />
                        <GaugeCard code="IND-07" label="2. Mise en œuvre des recommandations des PTF" when={cumul} value={P['IND-07']} note="recommandations réalisées / formulées" />
                        <GaugeCard code="IND-08" label="3. Réalisation des indicateurs du cadre logique" when={cumul} value={P['IND-08']} note="valeurs atteintes / cibles du cadre logique" />
                        <div className="dgf-panel flex min-w-0 flex-col p-4">
                            <p className="font-mono text-[0.65rem] font-bold text-[#1F6E4A]">IND-09</p>
                            <p className="text-sm leading-snug font-semibold">4. Délai de mise en vigueur (jours)</p>
                            <p className="text-dgf-muted text-[0.7rem]">conventions signées au {asOf}</p>
                            <p className="dgf-num mt-4 text-4xl font-extrabold tracking-[-0.02em] text-[#273142] dark:text-white">
                                <CountUp value={P['IND-09'] ?? '—'} /> <span className="text-dgf-muted text-sm font-medium">jours</span>
                            </p>
                            <p className="text-dgf-muted mt-auto text-xs">moyenne entre signature et mise en vigueur</p>
                        </div>
                        <GaugeCard code="IND-10" label="5. Durée du projet" when={`au ${asOf}`} value={P['IND-10']} note="part de la période d’exécution consommée : (date − mise en vigueur) ÷ (date limite de décaissement − mise en vigueur) · moyenne des projets en vigueur" />
                    </div>
                    <p className="text-dgf-muted text-xs">Exemple : taux de décaissement périodique = montant décaissé sur la période ÷ montant prévu × 100.</p>
                </section>

                <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                    <Card title="Prévu et réalisé, par mois" hint="FCFA · 12 derniers mois · prévu mensuel estimé (plan de décaissement non saisi)">
                        <PlannedActual months={monthly} />
                    </Card>
                    <Card title="Exécution financière cumulée" hint="taux de décaissement cumulé, fin de mois">
                        <Curve months={monthly} />
                    </Card>
                </div>

            </div>
        </AppLayout>
    );
}

function GaugeCard({
    code,
    label,
    when,
    value,
    note,
    threshold,
}: {
    code: string;
    label: string;
    when: string;
    value: string | null;
    note: string;
    threshold?: number;
}) {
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
            <p className="text-dgf-muted text-[0.7rem]">{when}</p>
            <svg viewBox="0 0 100 58" className="mx-auto mt-2 w-36" role="img" aria-label={`${label} : ${pct(value, 1)}`}>
                <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="#F1EFEA" strokeWidth="10" strokeLinecap="round" />
                {v !== null && v > 0 && (
                    <path
                        d={`M10 50 A40 40 0 0 1 ${arc(v)}`}
                        fill="none"
                        stroke={below ? '#B42318' : '#E98735'}
                        strokeWidth="10"
                        strokeLinecap="round"
                    />
                )}
                {threshold !== undefined && <circle cx={arc(threshold).split(' ')[0]} cy={arc(threshold).split(' ')[1]} r="2.6" fill="#273142" />}
                <text x="50" y="48" textAnchor="middle" fontSize="15" fontWeight="700" fill="currentColor">
                    {value === null ? '—' : <CountUp svg value={`${String(Math.round(Number(value) * 10) / 10).replace('.', ',')} %`} />}
                </text>
            </svg>
            <p className="text-dgf-muted mt-1 text-xs break-words">{note}</p>
            {below && <p className="text-dgf-danger mt-1 text-xs font-semibold">Sous le seuil d’alerte ({threshold} %)</p>}
        </div>
    );
}

function AmountCard({
    code,
    label,
    when,
    value,
    tone,
}: {
    code: string;
    label: string;
    when: string;
    value: string | null;
    tone: 'orange' | 'green';
}) {
    return (
        <div
            className={cn(
                'flex min-w-0 flex-col justify-between rounded-3xl p-4 ring-1',
                tone === 'orange'
                    ? 'bg-gradient-to-br from-[#F19A50] to-[#E98735] ring-[#E98735]'
                    : 'bg-gradient-to-br from-[#EAF5EE] to-[#D9EDE2] ring-[#CFE6D9]',
            )}
        >
            <div>
                <p className={cn('font-mono text-[0.65rem] font-bold', tone === 'orange' ? 'text-[#273142]' : 'text-[#1F6E4A]')}>{code}</p>
                <p className="text-sm leading-snug font-semibold break-words text-[#273142]">{label}</p>
                <p className="text-[0.7rem] text-[#273142]/75">{when}</p>
            </div>
            <p className="dgf-num mt-3 font-serif text-[1.7rem] leading-none font-bold break-words text-[#273142]">
                <CountUp value={moneyShort(value)} /> <span className="text-xs font-medium">FCFA</span>
            </p>
            <p className="mt-1 text-xs text-[#273142]" title={money(value)}>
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
                        <span
                            className="w-1/3 rounded-t-md border border-dashed border-[#C9681E] bg-[#FFF1E5]"
                            style={{ height: `${(m.planned / max) * 100}%` }}
                        />
                        <span className="w-1/3 rounded-t-md bg-[#F19A50]/70" style={{ height: `${(m.committed / max) * 100}%` }} />
                        <span className="w-1/3 rounded-t-md bg-[#E98735]" style={{ height: `${(m.disbursed / max) * 100}%` }} />
                        <span className="pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-lg bg-[#273142] px-2 py-1 text-[0.68rem] whitespace-nowrap text-white group-hover:block">
                            {monthLabel(m.period)} · prévu {moneyShort(m.planned)} · engagé {moneyShort(m.committed)} · décaissé{' '}
                            {moneyShort(m.disbursed)}
                        </span>
                    </div>
                ))}
            </div>
            <div className="mt-1 flex gap-1.5 border-t border-[#E8E7E3] pt-1">
                {months.map((m) => (
                    <span key={m.period} className="text-dgf-muted min-w-0 flex-1 truncate text-center text-[0.6rem]">
                        {monthLabel(m.period)}
                    </span>
                ))}
            </div>
            <Legend
                items={[
                    ['border border-dashed border-[#C9681E] bg-[#FFF1E5]', 'Prévu (PTBA)'],
                    ['bg-[#F19A50]/70', 'Engagé'],
                    ['bg-[#E98735]', 'Décaissé'],
                ]}
            />
        </div>
    );
}

function Curve({ months }: { months: Month[] }) {
    const pts = months.map((m, i) => ({
        x: 8 + (i / Math.max(months.length - 1, 1)) * 284,
        y: m.cumulativeRate === null ? null : 130 - (Math.min(m.cumulativeRate, 100) / 100) * 115,
        m,
    }));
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

function Card({ title, hint, aside, children }: { title: string; hint?: string; aside?: ReactNode; children: ReactNode }) {
    return (
        <section className="min-w-0 rounded-3xl bg-[#FAF6F0] p-5 ring-1 ring-[#EFE6DA]">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h2 className="text-sm font-bold">{title}</h2>
                    {hint && <p className="text-dgf-muted text-xs break-words">{hint}</p>}
                </div>
                {aside}
            </div>
            {children}
        </section>
    );
}

function Legend({ items }: { items: [string, string][] }) {
    return (
        <ul className="text-dgf-muted mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {items.map(([cls, label]) => (
                <li key={label} className="flex items-center gap-1.5">
                    <span aria-hidden className={cn('size-2.5 rounded-sm', cls)} />
                    {label}
                </li>
            ))}
        </ul>
    );
}
