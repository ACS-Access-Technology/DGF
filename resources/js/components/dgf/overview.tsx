import { Kpi } from '@/components/dgf/kpi';
import { Empty, Section, StatusPill } from '@/components/dgf/registre';
import { date, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { CalendarClock, ChevronDown, ChevronRight, FileText, Flag, Gavel, HandCoins, ListChecks, TrendingUp, TriangleAlert, Wallet, type LucideIcon } from 'lucide-react';
import { Fragment, useState } from 'react';

/* The dashboard blocks of the static mock-up (docs/maquette-statique), fed by App\Services\Overview. */

type DecisionRow = {
    id: string;
    icon: 'depense' | 'marche' | 'condition' | 'echeance' | 'alerte';
    tone: 'critique' | 'orange' | 'vert';
    title: string | null;
    code: string | null;
    href: string;
    subtitle: string;
    where: string | null;
    detail: string | null;
    delay: { days: number; late: boolean; label: string } | null;
    action: { label: string; href: string; primary: boolean };
    note: string | null;
};
export type Overview = {
    states: { delais: number; surveiller: number; retard: number; critique: number };
    decisions: { key: string; label: string; intro: string; rows: DecisionRow[] }[];
    markers: { alerts: number; conditionsDone: number; conditionsTotal: number; reportsReceived: number; reportsExpected: number; reportsMonth: string };
    situation: {
        late: number;
        critical: number;
        watch: number;
        total: number;
        cumulativeRate: string | null;
        disbursed: string;
        envelope: string;
        periodRate: string | null;
        periodDisbursed: string;
        periodPlanned: string;
        year: number;
        remaining: string;
        remainingShare: string | null;
        agreements: number;
    };
    donors: { donor: string; projects: number; agreements: number; amount: string; disbursed: string; rate: string | null; blocked: number; financings?: { projectId: number; code: string; title: string; status: string; reference: string; type: string | null; amount: string; rate: string | null; deadline: string | null; blocked: number }[] }[];
    portfolios: { name: string; total: number; delais: number; surveiller: number; retard: number }[];
};

const ICON: Record<DecisionRow['icon'], LucideIcon> = { depense: FileText, marche: Gavel, condition: ListChecks, echeance: CalendarClock, alerte: Flag };
const MONTH = (p: string) => new Date(Number(p.slice(0, 4)), Number(p.slice(5, 7)) - 1, 1).toLocaleDateString('fr-FR', { month: 'long' });

/** « N décisions vous attendent »: tabs of rows, each with where it stands, the delay and the expected action. */
export function DecisionsCard({ tabs, canDecide }: { tabs: Overview['decisions']; canDecide: boolean }) {
    const first = tabs.find((t) => t.rows.length > 0)?.key ?? tabs[0]?.key;
    const [tab, setTab] = useState(first);
    const current = tabs.find((t) => t.key === tab) ?? tabs[0];
    const decisions = tabs.filter((t) => t.key === 'prorogations').reduce((n, t) => n + t.rows.length, 0);
    const blocked = tabs.find((t) => t.key === 'bloques')?.rows.length ?? 0;
    const title =
        canDecide && decisions > 0
            ? `${decisions} décision${decisions > 1 ? 's' : ''} vous attend${decisions > 1 ? 'ent' : ''}`
            : blocked > 0
              ? `${blocked} dossier${blocked > 1 ? 's sont bloqués' : ' est bloqué'} aujourd’hui`
              : 'Aucun dossier bloqué aujourd’hui';
    return (
        <section className="dgf-panel @container flex h-full min-w-0 flex-col px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-dgf-ink flex items-center gap-3 text-xl font-bold tracking-[-0.01em]">
                    <span aria-hidden className="dgf-ico dgf-ico-orange size-10">
                        <TriangleAlert className="size-5" />
                    </span>
                    {title}
                </h2>
                <Link href="/alertes" className="text-dgf-orange-ink inline-flex items-center gap-1 text-sm font-bold hover:text-[#1F6E4A]">
                    Voir toutes les alertes <ChevronRight className="size-4" />
                </Link>
            </div>
            <div role="tablist" aria-label="Ce qui vous attend" className="mt-4 flex flex-wrap gap-1.5">
                {tabs.map((t) => (
                    <button
                        key={t.key}
                        type="button"
                        role="tab"
                        aria-selected={t.key === current?.key}
                        onClick={() => setTab(t.key)}
                        className={cn(
                            'inline-flex items-center gap-2 rounded-[3px] px-3 py-1.5 text-[0.82rem] font-semibold ring-1 ring-inset',
                            t.key === current?.key ? 'dgf-selected ring-transparent' : 'bg-white text-[#5F6B7C] ring-[#DFE2E7] hover:text-[#1F6E4A] dark:bg-white/5 dark:text-white/80 dark:ring-white/10',
                        )}
                    >
                        {t.label}
                        <b className={cn('rounded-[3px] px-1.5 text-[0.72rem]', t.key === current?.key ? 'bg-white/25' : 'bg-[#F1F2F4] text-[#273142] dark:bg-white/10 dark:text-white')}>{t.rows.length}</b>
                    </button>
                ))}
            </div>
            {current?.intro && <p className="text-dgf-muted mt-3 text-sm">{current.intro}</p>}
            {current && current.rows.length === 0 ? (
                <div className="mt-3 flex flex-1">
                    <Empty className="flex w-full flex-1 items-center justify-center text-lg font-medium min-[1600px]:text-xl">Rien à traiter dans cet onglet.</Empty>
                </div>
            ) : (
                <ul className="mt-3 max-h-[420px] min-h-0 flex-1 divide-y divide-[#EFEEEA] overflow-y-auto border-t border-[#EFEEEA] pr-1 dark:divide-white/10 dark:border-white/10">
                    {current?.rows.map((r) => {
                        const Icon = ICON[r.icon];
                        return (
                            <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-4 @3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_5.5rem_13rem] @3xl:items-center">
                                <div className="relative min-w-0 pl-12">
                                    <span aria-hidden className={cn('dgf-ico absolute top-0.5 left-0 size-9', r.tone === 'orange' && 'dgf-ico-orange', r.tone === 'critique' && 'bg-[linear-gradient(160deg,#e5483b_0%,#d92d20_55%,#b42318_100%)]')}>
                                        <Icon className="size-[1.1rem]" />
                                    </span>
                                    <Link href={r.href} className="text-dgf-ink block text-[0.95rem] font-bold hover:text-[#9C5118]">
                                        {r.title ?? 'Projet'}
                                    </Link>
                                    <span className="text-dgf-muted block text-xs">
                                        {r.code && <span className="font-mono">{r.code} · </span>}
                                        {r.subtitle}
                                    </span>
                                </div>
                                <div className="col-span-2 min-w-0 text-sm @3xl:col-span-1">
                                    {r.where && <b className="text-dgf-ink block">{r.where}</b>}
                                    {r.detail && <span className="text-dgf-muted line-clamp-2 block text-xs">{r.detail}</span>}
                                </div>
                                <div className="col-start-2 row-start-1 text-right whitespace-nowrap @3xl:col-start-auto @3xl:row-start-auto">
                                    {r.delay ? (
                                        <>
                                            <span className={cn('dgf-num block text-2xl leading-none font-extrabold', r.delay.late ? (r.tone === 'critique' ? 'text-[#D92D20]' : 'text-[#C2560F]') : 'text-[#273142] dark:text-white')}>
                                                {r.delay.late ? '+ ' : ''}
                                                {r.delay.days} j
                                            </span>
                                            <small className="text-dgf-muted text-xs">{r.delay.label}</small>
                                        </>
                                    ) : (
                                        <small className="text-dgf-muted text-xs">sans échéance</small>
                                    )}
                                </div>
                                <div className="col-span-2 text-center @3xl:col-span-1">
                                    <Link
                                        href={r.action.href}
                                        className={cn(
                                            'dgf-btn flex h-10 w-full items-center justify-center gap-2 px-3 text-sm font-semibold',
                                            r.action.primary ? 'bg-[#E98735] text-[#273142] hover:bg-[#D9772A]' : 'border border-[#DFE2E7] bg-white text-[#273142] hover:border-[#E98735] dark:bg-white/5 dark:text-white',
                                        )}
                                    >
                                        <Flag className="size-4" /> {r.action.label}
                                    </Link>
                                    {r.note && <small className="text-dgf-muted mt-1.5 block text-xs">{r.note}</small>}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}

function Ring({ delais, surveiller, retard, total }: { delais: number; surveiller: number; retard: number; total: number }) {
    const parts = [
        { value: delais, color: '#27865B' },
        { value: surveiller, color: '#F6C193' },
        { value: retard, color: '#E98735' },
    ];
    const r = 36;
    const c = 2 * Math.PI * r;
    let offset = 0;
    return (
        <svg viewBox="0 0 92 92" className="size-[92px]" role="img" aria-label={`${delais} dans les délais, ${surveiller} à surveiller, ${retard} en retard`}>
            <circle cx="46" cy="46" r={r} fill="none" stroke="#E6E9E7" strokeWidth="10" />
            {parts.map((p, i) => {
                const len = total ? (p.value / total) * c : 0;
                const el = <circle key={i} cx="46" cy="46" r={r} fill="none" stroke={p.color} strokeWidth="10" strokeDasharray={`${len} ${c}`} strokeDashoffset={-offset} transform="rotate(-90 46 46)" />;
                offset += len;
                return el;
            })}
            <text x="46" y="52" textAnchor="middle" className="fill-[#273142] text-[22px] font-extrabold dark:fill-white">
                {total}
            </text>
        </svg>
    );
}

/** « État des N projets »: one ring, or one ring per portfolio for the Directeur DSEPPP. */
export function StateCard({ states, markers, portfolios }: { states: Overview['states']; markers: Overview['markers']; portfolios?: Overview['portfolios'] }) {
    const late = states.retard + states.critique;
    const total = states.delais + states.surveiller + late;
    if (portfolios && portfolios.length > 0) {
        return (
            <section className="dgf-panel flex h-full min-w-0 flex-col px-4 py-3">
                <h2 className="dgf-eyebrow">État des {total} projets, par portefeuille</h2>
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[2px] bg-[#27865B]" /> Dans les délais</span>
                    <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[2px] bg-[#F6C193]" /> À surveiller</span>
                    <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[2px] bg-[#E98735]" /> En retard</span>
                </p>
                <ul className="mt-4 grid grid-cols-2 justify-items-center gap-4 sm:grid-cols-4">
                    {portfolios.map((p) => (
                        <li key={p.name} className="flex flex-col items-center text-center">
                            <Ring delais={p.delais} surveiller={p.surveiller} retard={p.retard} total={p.total} />
                            <p className="text-dgf-ink mt-1 text-sm font-bold">{p.name}</p>
                            <p className="mt-0.5 flex gap-2 text-xs font-bold">
                                <span className="text-[#1F6E4A]">{p.delais}</span>
                                <span className="text-[#9C5118]">{p.surveiller}</span>
                                <span className="text-[#C2560F]">{p.retard}</span>
                            </p>
                        </li>
                    ))}
                </ul>
                <p className="text-dgf-muted mt-4 text-center text-sm">
                    Ensemble : <b className="text-dgf-ink">{states.delais}</b> dans les délais, <b className="text-dgf-ink">{states.surveiller}</b> à surveiller, <b className="text-dgf-ink">{late}</b> en retard.
                </p>
                <Markers markers={markers} />
            </section>
        );
    }
    const parts = [
        { key: 'delais', label: 'Dans les délais', note: 'Aucune alerte de gravité moyenne ou haute', value: states.delais, color: '#27865B' },
        { key: 'surveiller', label: 'À surveiller', note: 'Échéance proche ou écart modéré', value: states.surveiller, color: '#F6C193' },
        { key: 'retard', label: 'En retard', note: states.critique ? `dont ${states.critique} en retard critique` : 'Au moins un délai dépassé', value: late, color: '#E98735' },
    ];
    const r = 54;
    const c = 2 * Math.PI * r;
    let offset = 0;
    return (
        <section className="dgf-panel @container flex h-full min-w-0 flex-col px-4 py-3">
            <h2 className="dgf-eyebrow">État des {total} projets</h2>
            <div className="flex flex-1 flex-col items-center gap-4 py-4 @sm:flex-row @sm:gap-6">
                <svg viewBox="0 0 140 140" className="size-36 shrink-0" role="img" aria-label={parts.map((p) => `${p.label} : ${p.value}`).join(', ')}>
                    <circle cx="70" cy="70" r={r} fill="none" stroke="#E6E9E7" strokeWidth="14" />
                    {parts.map((p) => {
                        const len = total ? (p.value / total) * c : 0;
                        const el = <circle key={p.key} cx="70" cy="70" r={r} fill="none" stroke={p.color} strokeWidth="14" strokeDasharray={`${len} ${c}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)" />;
                        offset += len;
                        return el;
                    })}
                    <text x="70" y="70" textAnchor="middle" className="fill-[#273142] text-[30px] font-extrabold dark:fill-white">
                        {total}
                    </text>
                    <text x="70" y="90" textAnchor="middle" className="fill-[#5F6B7C] text-[11px]">
                        projets
                    </text>
                </svg>
                <ul className="w-full min-w-0 flex-1 divide-y divide-[#EFEEEA] dark:divide-white/10">
                    {parts.map((p) => (
                        <li key={p.key}>
                            <Link
                                href={`/projets?etat=${p.key}`}
                                className="flex items-center gap-2.5 rounded-[5px] px-2 py-2.5 transition-[background-color,box-shadow] duration-200 hover:shadow-[0_8px_18px_-12px_rgba(39,49,66,0.45)]"
                                style={{ ['--kpi' as string]: p.color }}
                                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = `${p.color}22`; }}
                                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = ''; }}
                            >
                                <span aria-hidden className="size-2.5 shrink-0 rounded-[2px]" style={{ background: p.color }} />
                                <span className="min-w-0 flex-1">
                                    <b className="text-dgf-ink block text-sm">{p.label}</b>
                                    <small className="text-dgf-muted block text-xs">{p.note}</small>
                                </span>
                                <b className="dgf-num text-dgf-ink text-xl">{p.value}</b>
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
            <Markers markers={markers} />
        </section>
    );
}

function Markers({ markers }: { markers: Overview['markers'] }) {
    return (
        <dl className="mt-4 grid grid-cols-3 border-t border-[#EFEEEA] pt-4 dark:border-white/10">
            {[
                { value: markers.alerts, unit: '', label: 'Alertes ouvertes', note: 'à traiter' },
                { value: markers.conditionsDone, unit: ` sur ${markers.conditionsTotal}`, label: 'Conditions levées', note: `${Math.max(markers.conditionsTotal - markers.conditionsDone, 0)} restent à lever` },
                { value: markers.reportsReceived, unit: ` sur ${markers.reportsExpected}`, label: 'Déclarations reçues', note: `pour le mois de ${MONTH(markers.reportsMonth)}` },
            ].map((m, i) => (
                <div key={m.label} className={cn('flex min-w-0 flex-col px-3', i === 0 ? 'pl-0' : 'border-l border-[#EFEEEA] dark:border-white/10')}>
                    <dd className="dgf-num text-dgf-ink text-xl font-extrabold whitespace-nowrap">
                        {m.value}
                        <small className="text-dgf-muted text-xs font-semibold">{m.unit}</small>
                    </dd>
                    <dt className="text-dgf-ink mt-1 text-xs font-semibold">{m.label}</dt>
                    <p className="text-dgf-muted text-[0.7rem]">{m.note}</p>
                </div>
            ))}
        </dl>
    );
}

function Bar({ value, color }: { value: number | null; color: string }) {
    return (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#E6E9E7] dark:bg-white/10" aria-hidden>
            <span className="block h-full rounded-full" style={{ width: `${Math.min(Math.max(value ?? 0, 0), 100)}%`, background: color }} />
        </div>
    );
}

function Formula({ title, note }: { title: string; note: string }) {
    return (
        <p className="mt-3 border-t border-[#EFEEEA] pt-2.5 text-xs font-semibold text-[#273142] dark:border-white/10 dark:text-white">
            {title}
            <small className="text-dgf-muted block font-normal">{note}</small>
        </p>
    );
}

/** « Situation d'ensemble des N projets »: four indicator tiles with their formula. */
export function SituationTiles({ s, asOf }: { s: Overview['situation']; asOf: string }) {
    return (
        <section aria-labelledby="situation-title">
            <h2 id="situation-title" className="dgf-eyebrow mb-3">
                Situation d’ensemble des {s.total} projets
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Kpi icon={TriangleAlert} tone="green" label="Projets en retard" value={s.late} unit={`sur ${s.total}`} note={<>{s.critical ? <b>dont {s.critical} en retard critique, </b> : null}et {s.watch} projet(s) à surveiller</>} href="/projets">
                    <Formula title="Projets en retard, retard critique compris" note={`Calculé le ${asOf}`} />
                </Kpi>
                <Kpi icon={HandCoins} tone="green" label="Taux de décaissement cumulé" value={pct(s.cumulativeRate, 1).replace(' %', '')} unit="%">
                    <Bar value={s.cumulativeRate === null ? null : Number(s.cumulativeRate)} color="#27865B" />
                    <p className="text-dgf-muted mt-2 text-xs">
                        <b className="text-dgf-ink">{moneyShort(s.disbursed)} FCFA</b> sur {moneyShort(s.envelope)}, avenants inclus
                    </p>
                    <Formula title="Total décaissé ÷ montant du financement" note={`Cumul au ${asOf}`} />
                </Kpi>
                <Kpi icon={TrendingUp} tone="green" label="Taux de décaissement de la période" value={s.periodRate === null ? '—' : pct(s.periodRate, 1).replace(' %', '')} unit="%">
                    <Bar value={s.periodRate === null ? null : Number(s.periodRate)} color="#27865B" />
                    <p className="text-dgf-muted mt-2 text-xs">
                        <b className="text-dgf-ink">{moneyShort(s.periodDisbursed)}</b> décaissés sur {moneyShort(s.periodPlanned)} prévus au PTBA
                    </p>
                    <Formula title="Décaissé sur la période ÷ montant prévu" note={`Année ${s.year}`} />
                </Kpi>
                <Kpi icon={Wallet} tone="green" label="Montant restant à décaisser" value={moneyShort(s.remaining)} unit="FCFA" note={<>soit <b>{pct(s.remainingShare, 1)}</b> des {s.agreements} financements</>}>
                    <Formula title="Montant du financement − montant décaissé" note={`Cumul au ${asOf}`} />
                </Kpi>
            </div>
        </section>
    );
}

/** « Projets par bailleur »: a co-financed project counts with each of its donors, once in the total. */
export function DonorsCard({ rows }: { rows: Overview['donors'] }) {
    const [open, setOpen] = useState<string | null>(null);
    const total = rows.reduce((t, r) => t + Number(r.amount), 0);
    const paid = rows.reduce((t, r) => t + Number(r.disbursed), 0);
    return (
        <Section title="Projets par bailleur" aside={<Link href="/partenaires/bailleurs" className="dgf-link">Voir les bailleurs</Link>}>
            {rows.length === 0 ? (
                <Empty>Aucun financement sur votre périmètre.</Empty>
            ) : (
                <div className="-mx-4 -my-3 overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="text-dgf-muted text-left text-xs">
                            <tr className="border-b border-[#EFEEEA] dark:border-white/10">
                                <th className="px-6 py-2.5 font-semibold">Bailleur</th>
                                <th className="px-3 py-2.5 text-right font-semibold">Projets</th>
                                <th className="px-3 py-2.5 text-right font-semibold">Financements</th>
                                <th className="px-3 py-2.5 text-right font-semibold">Montant, FCFA</th>
                                <th className="px-3 py-2.5 text-right font-semibold">Décaissé</th>
                                <th className="px-6 py-2.5 text-right font-semibold">Dossiers</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((r) => {
                                const expanded = open === r.donor;
                                return (
                                    <Fragment key={r.donor}>
                                        <tr className="border-b border-[#EFEEEA] dark:border-white/10">
                                            <td className="px-6 py-2.5">
                                                <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : r.donor)} className="text-dgf-ink flex items-center gap-2 text-left font-semibold hover:text-[#9C5118]">
                                                    <ChevronDown className={cn('size-4 shrink-0 transition-transform', !expanded && '-rotate-90')} aria-hidden />
                                                    {r.donor}
                                                </button>
                                            </td>
                                            <td className="dgf-num px-3 py-2.5 text-right">{r.projects}</td>
                                            <td className="dgf-num px-3 py-2.5 text-right">{r.agreements}</td>
                                            <td className="dgf-num px-3 py-2.5 text-right">{moneyShort(r.amount)}</td>
                                            <td className="dgf-num px-3 py-2.5 text-right">{pct(r.rate, 0)}</td>
                                            <td className={cn('px-6 py-2.5 text-right text-xs font-semibold', r.blocked ? 'text-[#C2560F]' : 'text-dgf-muted')}>{r.blocked ? `${r.blocked} bloqué(s)` : 'Aucun'}</td>
                                        </tr>
                                        {expanded && (r.financings ?? []).map((f) => (
                                            <tr key={`${r.donor}-${f.reference}`} className="border-b border-[#EFEEEA] bg-[#F7F8F7] text-xs dark:border-white/10 dark:bg-white/[0.03]">
                                                <td className="py-2 pr-3 pl-12" colSpan={2}>
                                                    <Link href={`/projets/${f.projectId}`} className="text-dgf-ink font-semibold hover:text-[#9C5118]">
                                                        <span className="text-dgf-muted font-mono">{f.code}</span> {f.title}
                                                    </Link>
                                                    <span className="text-dgf-muted block">{f.reference}{f.type ? ` · ${f.type}` : ''}{f.deadline ? ` · limite ${date(f.deadline)}` : ''}</span>
                                                </td>
                                                <td className="px-3 py-2"><StatusPill status={f.status} /></td>
                                                <td className="dgf-num px-3 py-2 text-right">{moneyShort(f.amount)}</td>
                                                <td className="dgf-num px-3 py-2 text-right">{pct(f.rate, 0)}</td>
                                                <td className={cn('px-6 py-2 text-right font-semibold', f.blocked ? 'text-[#C2560F]' : 'text-dgf-muted')}>{f.blocked ? `${f.blocked} bloqué(s)` : 'Aucun'}</td>
                                            </tr>
                                        ))}
                                    </Fragment>
                                );
                            })}
                        </tbody>
                        <tfoot>
                            <tr className="text-dgf-ink border-t border-[#DFE2E7] font-bold dark:border-white/10">
                                <td className="px-6 py-2.5">Ensemble</td>
                                <td colSpan={2} />
                                <td className="dgf-num px-3 py-2.5 text-right">{moneyShort(String(total))}</td>
                                <td className="dgf-num px-3 py-2.5 text-right">{total ? pct(String((paid / total) * 100), 0) : '—'}</td>
                                <td className="px-6 py-2.5 text-right">{rows.reduce((t, r) => t + r.blocked, 0)} bloqué(s)</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            )}
            <p className="text-dgf-muted mt-3 text-xs">Un projet cofinancé compte chez chacun de ses bailleurs, mais une seule fois dans le total.</p>
        </Section>
    );
}


