import { DemoNotice, Empty, ExecutionBar, LedgerStrip, LifecycleThread, MonthlyColumns, PageHead, RankedBars, Section, StatusPill, Tag, type LedgerItem } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, dueIn, money, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { ArrowRight, ChevronDown, LayoutDashboard, Printer } from 'lucide-react';
import { useState } from 'react';

type Profile = 'dg' | 'directeur' | 'sous_directeur' | 'chef_projet' | 'suivi' | 'superviseur' | 'externe' | 'standard';
type Row = {
    id: number; code: string; title: string; status: string; sector: string | null; ministry: string | null;
    envelope: string; disbursed: string; committed: string; rate: string | null; physical: number | null;
    deadline: string | null; suspensionRisk: boolean; openRecommendations: number; locked: boolean;
};
type Group = { key: number; label: string; envelope: number; disbursed: number; rate: string | null; projects: number };
type Props = {
    profile: Profile;
    asOf: string;
    byStatus: Record<string, number>;
    totals: { projects: number; active: number; envelope: string; disbursed: string; committed: string; remaining: string; rate: string | null; physical: number | null; counterpartEnvelope: string; counterpartDisbursed: string };
    monthly: { period: string; label: string; value: number }[];
    donors: Group[];
    sectors: Group[];
    regions: { key: number; label: string; projects: number; envelope: number }[];
    deadlines: { projectId: number; code: string; title: string; kind: string; reference: string; date: string }[];
    atRisk: Row[];
    alerts: { id: number; code: string; subject: string; message: string; due_on: string | null; project: { id: number; code: string } | null }[];
    alertCount: number;
    portfolio: Row[];
    queue: { id: number; number: string; subject: string; since: string; circuit: string }[];
    mail: { id: number; number: string; subject: string; priority: string; due: string | null }[];
    quality: { label: string; projects: { id: number; code: string }[] }[];
    demo: boolean;
};

const HEAD: Record<Profile, { eyebrow: string; title: string }> = {
    dg: { eyebrow: 'Direction Générale · Vue stratégique', title: 'Portefeuille des projets et programmes de l’État' },
    directeur: { eyebrow: 'Direction DSEPPP · Pilotage opérationnel', title: 'Suivi-évaluation du portefeuille' },
    sous_directeur: { eyebrow: 'Sous-direction · Coordination', title: 'Portefeuille et validations de l’équipe' },
    chef_projet: { eyebrow: 'Chargé de portefeuille', title: 'Mes projets suivis' },
    suivi: { eyebrow: 'Suivi-évaluation · Qualité des données', title: 'Contrôle et indicateurs du portefeuille' },
    superviseur: { eyebrow: 'Cellule de synthèse', title: 'Vision consolidée du portefeuille' },
    externe: { eyebrow: 'Espace contributeur', title: 'Projets de votre périmètre' },
    standard: { eyebrow: 'Accueil', title: 'Projets de votre périmètre' },
};

export default function Dashboard(props: Props) {
    const { profile, totals, alertCount } = props;
    const head = HEAD[profile];
    const strategic = profile === 'dg' || profile === 'superviseur';
    const manager = profile === 'directeur' || profile === 'sous_directeur';

    const ledger: LedgerItem[] = [
        { label: 'Enveloppe des financements', value: moneyShort(totals.envelope), unit: 'FCFA', note: `${totals.active} projets actifs sur ${totals.projects}`, href: '/projets' },
        { label: 'Décaissé cumulé', tone: 'green', value: moneyShort(totals.disbursed), unit: 'FCFA', note: <>Taux cumulé <strong className="text-dgf-ink">{pct(totals.rate, 1)}</strong></> },
        { label: 'Reste à décaisser', value: moneyShort(totals.remaining), unit: 'FCFA', note: 'Hors contrepartie de l’État' },
        { label: 'Exécution physique', tone: 'green', value: totals.physical === null ? '—' : String(totals.physical).replace('.', ','), unit: '%', note: 'Moyenne simple, indicative' },
        { label: 'Alertes ouvertes', tone: alertCount ? 'alert' : 'green', value: alertCount, note: alertCount ? 'À prendre en compte' : 'Aucune en attente', href: '/alertes' },
    ];

    return (
        <AppLayout breadcrumbs={[{ title: 'Tableau de bord', href: '/dashboard' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={LayoutDashboard}
                    eyebrow={head.eyebrow}
                    title={head.title}
                    meta={<>Situation au {props.asOf} · contre-valeur FCFA, taux de change datés</>}
                    actions={
                        <>
                            <button type="button" onClick={() => window.print()} className="no-print inline-flex h-10 items-center gap-2 rounded-full bg-white/85 px-4 text-sm font-semibold text-dgf-ink shadow-sm hover:bg-white">
                                <Printer className="size-4" /> Imprimer / PDF
                            </button>
                            <Link href="/projets" className="inline-flex h-10 items-center gap-2 rounded-full bg-[#00783A] px-4 text-sm font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,80,40,0.9)] hover:bg-[#006B32]">
                                Portefeuille <ArrowRight className="size-4" />
                            </Link>
                        </>
                    }
                />
                {props.demo && <DemoNotice />}

                <LedgerStrip items={ledger} />

                {profile !== 'externe' && (
                    <Section title="Trajectoire du portefeuille" aside="Cliquer un statut pour ouvrir la liste filtrée">
                        <LifecycleThread counts={props.byStatus} hrefFor={(status) => `/projets?status=${status}`} />
                    </Section>
                )}

                {(strategic || manager) && (
                    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                        <Section title="Exécution financière consolidée" aside="12 derniers mois">
                            <ExecutionBar ceiling={Number(totals.envelope)} disbursed={Number(totals.disbursed)} committed={Number(totals.committed)} />
                            <div className="mt-5">
                                <p className="mb-2 text-xs font-medium text-dgf-muted">Décaissements mensuels (contre-valeur FCFA)</p>
                                <MonthlyColumns points={props.monthly} />
                            </div>
                            {Number(totals.counterpartEnvelope) > 0 && (
                                <p className="mt-4 border-t border-dgf-rule pt-3 text-xs text-dgf-muted">
                                    Contrepartie de l’État : <span className="dgf-num font-semibold text-dgf-ink">{moneyShort(totals.counterpartDisbursed)}</span> mobilisés sur{' '}
                                    <span className="dgf-num font-semibold text-dgf-ink">{moneyShort(totals.counterpartEnvelope)} FCFA</span> ({pct((Number(totals.counterpartDisbursed) / Number(totals.counterpartEnvelope)) * 100)})
                                </p>
                            )}
                        </Section>
                        <Deadlines items={props.deadlines} />
                    </div>
                )}

                {manager && (
                    <div className="grid gap-5 lg:grid-cols-2">
                        <Queue items={props.queue} />
                        <Mail items={props.mail} />
                    </div>
                )}

                {(strategic || manager) && (
                    <div className="grid gap-5 lg:grid-cols-3">
                        <Section title="Par bailleur" aside="enveloppe · taux décaissé">
                            <RankedBars rows={props.donors.map((d) => ({ key: d.key, label: d.label, sub: `${d.projects} proj.`, value: d.envelope, display: `${moneyShort(d.envelope)} · ${pct(d.rate)}` }))} />
                        </Section>
                        <Section title="Par secteur">
                            <RankedBars rows={props.sectors.map((s) => ({ key: s.key, label: s.label, sub: `${s.projects} proj.`, value: s.envelope, display: `${moneyShort(s.envelope)} · ${pct(s.rate)}`, href: `/projets?sector_id=${s.key}` }))} />
                        </Section>
                        <Section title="Par région d’intervention" aside="non additif">
                            <RankedBars rows={props.regions.map((r) => ({ key: r.key, label: r.label, sub: `${r.projects} proj.`, value: r.envelope, display: moneyShort(r.envelope) }))} empty="Aucune zone renseignée." />
                        </Section>
                    </div>
                )}

                {profile === 'suivi' && <Quality items={props.quality} />}

                {(profile === 'chef_projet' || profile === 'suivi' || profile === 'externe' || profile === 'standard') && (
                    <div className={cn('grid gap-5', profile === 'chef_projet' && 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]')}>
                        <Portfolio rows={props.portfolio} />
                        {profile === 'chef_projet' && (
                            <div className="flex flex-col gap-5">
                                <Deadlines items={props.deadlines} />
                                <Mail items={props.mail} />
                            </div>
                        )}
                    </div>
                )}

                {profile !== 'externe' && (
                    <div className="grid gap-5 lg:grid-cols-2">
                        <AtRisk rows={props.atRisk} />
                        <Alerts items={props.alerts} count={alertCount} />
                    </div>
                )}

                {(strategic || manager) && <Portfolio rows={props.portfolio} />}
            </div>
        </AppLayout>
    );
}

function Deadlines({ items }: { items: Props['deadlines'] }) {
    return (
        <Section title="Échéances critiques" aside="12 prochains mois">
            {items.length === 0 ? (
                <Empty>Aucune échéance dans les douze prochains mois.</Empty>
            ) : (
                <ol className="-my-1 divide-y divide-dgf-rule">
                    {items.map((item, i) => {
                        const overdue = new Date(item.date) < new Date();
                        const soon = !overdue && new Date(item.date).getTime() - Date.now() < 183 * 86400000;
                        return (
                            <li key={i}>
                                <Link href={`/projets/${item.projectId}`} className="grid grid-cols-[5.9rem_minmax(0,1fr)] gap-2 py-2.5 hover:bg-dgf-orange-wash">
                                    <span className="dgf-num pt-0.5 text-sm font-semibold text-dgf-ink">{date(item.date)}</span>
                                    <span className="min-w-0">
                                        <span className="block truncate text-sm text-dgf-ink">{item.kind}</span>
                                        <span className="block truncate text-xs text-dgf-muted">
                                            {item.code} · {item.reference} ·{' '}
                                            <span className={cn('font-semibold', overdue ? 'text-dgf-danger' : soon ? 'text-dgf-orange-ink' : '')}>{dueIn(item.date)}</span>
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ol>
            )}
        </Section>
    );
}

function AtRisk({ rows }: { rows: Row[] }) {
    return (
        <Section title="Projets en difficulté" aside="risque de suspension ou suspendus">
            {rows.length === 0 ? (
                <Empty>Aucun projet signalé à risque.</Empty>
            ) : (
                <ul className="-my-1 divide-y divide-dgf-rule">
                    {rows.map((row) => (
                        <li key={row.id}>
                            <Link href={`/projets/${row.id}`} className="block py-2.5 hover:bg-dgf-orange-wash">
                                <div className="flex items-center justify-between gap-3">
                                    <span className="min-w-0 truncate text-sm font-medium text-dgf-ink">{row.title}</span>
                                    <StatusPill status={row.status} />
                                </div>
                                <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                                    <ExecutionBar compact ceiling={Number(row.envelope)} disbursed={Number(row.disbursed)} committed={Number(row.committed)} />
                                    <span className="dgf-num text-xs text-dgf-muted">
                                        décaissé <strong className="text-dgf-ink">{pct(row.rate, 1)}</strong>
                                    </span>
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </Section>
    );
}

function Alerts({ items, count }: { items: Props['alerts']; count: number }) {
    return (
        <Section title="Alertes métier" aside={<Link href="/alertes" className="dgf-link">Toutes ({count})</Link>}>
            {items.length === 0 ? (
                <Empty>Aucune alerte ouverte dans votre périmètre.</Empty>
            ) : (
                <ul className="-my-1 divide-y divide-dgf-rule">
                    {items.map((alert) => (
                        <li key={alert.id} className="flex gap-3 py-2.5">
                            <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rotate-45', alert.code === 'suspension' ? 'bg-dgf-danger' : 'bg-dgf-orange')} />
                            <div className="min-w-0 flex-1">
                                <p className="text-sm text-dgf-ink">
                                    <span className="font-medium">{alert.subject}</span>
                                    {alert.project && (
                                        <Link href={`/projets/${alert.project.id}`} className="dgf-link ml-2 text-xs">
                                            {alert.project.code}
                                        </Link>
                                    )}
                                </p>
                                <p className="truncate text-xs text-dgf-muted">{alert.message}</p>
                            </div>
                            {alert.due_on && <span className="dgf-num shrink-0 text-xs text-dgf-muted">{date(alert.due_on)}</span>}
                        </li>
                    ))}
                </ul>
            )}
        </Section>
    );
}

function Queue({ items }: { items: Props['queue'] }) {
    return (
        <Section title="File de validation" aside={`${items.length} en attente de votre visa`}>
            {items.length === 0 ? (
                <Empty>Aucune étape de circuit ne vous attend.</Empty>
            ) : (
                <ul className="-my-1 divide-y divide-dgf-rule">
                    {items.map((item) => (
                        <li key={item.id}>
                            <Link href={`/courriers/${item.id}`} className="flex items-center gap-3 py-2.5 hover:bg-dgf-orange-wash">
                                <span className="dgf-num shrink-0 font-mono text-xs text-dgf-muted">{item.number}</span>
                                <span className="min-w-0 flex-1 truncate text-sm text-dgf-ink">{item.subject}</span>
                                <span className="shrink-0 text-xs text-dgf-muted">depuis le {date(item.since)}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </Section>
    );
}

function Mail({ items }: { items: Props['mail'] }) {
    return (
        <Section title="Courriers imputés" aside={<Link href="/courriers" className="dgf-link">Courriers</Link>}>
            {items.length === 0 ? (
                <Empty>Aucun courrier en attente de traitement.</Empty>
            ) : (
                <ul className="-my-1 divide-y divide-dgf-rule">
                    {items.map((item) => {
                        const late = item.due !== null && new Date(item.due) < new Date();
                        return (
                            <li key={item.id}>
                                <Link href={`/courriers/${item.id}`} className="block py-2.5 hover:bg-dgf-orange-wash">
                                    <p className="truncate text-sm text-dgf-ink">{item.subject}</p>
                                    <p className="mt-0.5 flex items-center gap-2 text-xs text-dgf-muted">
                                        <span className="font-mono">{item.number}</span>
                                        {item.priority === 'haute' && <Tag tone="active">Priorité haute</Tag>}
                                        {item.due && <span className={cn(late && 'font-semibold text-dgf-danger')}>échéance {date(item.due)}{late && ' · en retard'}</span>}
                                    </p>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Section>
    );
}

function Quality({ items }: { items: Props['quality'] }) {
    return (
        <Section title="Contrôles de cohérence et de complétude" aside="à corriger avec les UGP et chargés de portefeuille">
            <ul className="grid gap-x-6 gap-y-3 md:grid-cols-2 xl:grid-cols-3">
                {items.map((item) => (
                    <li key={item.label} className="border-l-2 pl-3" style={{ borderColor: item.projects.length ? 'var(--color-dgf-orange)' : 'var(--color-dgf-green)' }}>
                        <p className="flex items-baseline justify-between gap-2 text-sm text-dgf-ink">
                            {item.label}
                            <span className={cn('dgf-num font-serif text-lg font-semibold', item.projects.length ? 'text-dgf-orange-ink' : 'text-dgf-green-ink')}>{item.projects.length}</span>
                        </p>
                        <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs">
                            {item.projects.length === 0 ? (
                                <span className="text-dgf-green-ink">✓ Conforme</span>
                            ) : (
                                item.projects.slice(0, 6).map((p) => (
                                    <Link key={p.id} href={`/projets/${p.id}`} className="dgf-link">
                                        {p.code}
                                    </Link>
                                ))
                            )}
                            {item.projects.length > 6 && <span className="text-dgf-muted">+{item.projects.length - 6}</span>}
                        </p>
                    </li>
                ))}
            </ul>
        </Section>
    );
}

const PAGE = 10;

export function Portfolio({ rows }: { rows: Row[] }) {
    const [expanded, setExpanded] = useState(false);
    const shown = expanded ? rows : rows.slice(0, PAGE);
    return (
        <Section title="Portefeuille détaillé" aside={`${rows.length} projet(s)`} className="overflow-hidden">
            {rows.length === 0 ? (
                <Empty>Aucun projet dans votre périmètre.</Empty>
            ) : (
                <div className="-mx-4 -my-4 overflow-x-auto">
                    <table className="w-full min-w-[760px] text-sm">
                        <thead>
                            <tr className="border-b border-dgf-line bg-dgf-paper text-left text-[0.68rem] tracking-wide text-dgf-muted uppercase">
                                <th className="px-4 py-2 font-semibold">Projet</th>
                                <th className="px-3 py-2 font-semibold">Statut</th>
                                <th className="px-3 py-2 text-right font-semibold">Enveloppe</th>
                                <th className="w-48 px-3 py-2 font-semibold">Exécution financière</th>
                                <th className="px-3 py-2 text-right font-semibold">Physique</th>
                                <th className="px-4 py-2 text-right font-semibold">Date limite</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-dgf-rule">
                            {shown.map((row) => (
                                <tr key={row.id} className="group hover:bg-dgf-orange-wash">
                                    <td className="max-w-72 px-4 py-2">
                                        <Link href={`/projets/${row.id}`} className="block">
                                            <span className="block truncate text-[0.84rem] font-medium text-dgf-ink group-hover:text-dgf-orange-ink">{row.title.replace(/ — (démonstration|fictif)$/u, '')}</span>
                                            <span className="block truncate font-mono text-[0.68rem] text-dgf-muted">{row.code}</span>
                                        </Link>
                                    </td>
                                    <td className="px-3 py-2">
                                        <StatusPill status={row.status} />
                                    </td>
                                    <td className="dgf-num px-3 py-2 text-right whitespace-nowrap text-dgf-ink" title={money(row.envelope)}>
                                        {moneyShort(row.envelope)}
                                    </td>
                                    <td className="px-3 py-2">
                                        <div className="flex items-center gap-2">
                                            <div className="flex-1">
                                                <ExecutionBar compact ceiling={Number(row.envelope)} disbursed={Number(row.disbursed)} committed={Number(row.committed)} />
                                            </div>
                                            <span className="dgf-num w-12 text-right text-xs font-semibold text-dgf-ink">{pct(row.rate)}</span>
                                        </div>
                                    </td>
                                    <td className="dgf-num px-3 py-2 text-right text-dgf-ink">{row.physical === null ? '—' : pct(row.physical)}</td>
                                    <td className="dgf-num px-4 py-2 text-right whitespace-nowrap text-dgf-muted">{date(row.deadline)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {rows.length > PAGE && (
                        <div className="flex items-center justify-between gap-3 border-t border-[#F4ECE1] bg-[#FFFBF6] px-4 py-2.5">
                            <button
                                type="button"
                                onClick={() => setExpanded((v) => !v)}
                                aria-expanded={expanded}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#F3DFC8] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#9A4600] hover:border-dgf-orange"
                            >
                                <ChevronDown className={cn('size-4 transition-transform', expanded && 'rotate-180')} />
                                {expanded ? 'Voir moins' : `Voir plus (${rows.length - PAGE})`}
                            </button>
                            <Link href="/projets" className="dgf-link text-sm">
                                Tout le portefeuille →
                            </Link>
                        </div>
                    )}
                </div>
            )}
        </Section>
    );
}
