import { Kpi, Ring, Spark } from '@/components/dgf/kpi';
import { ProjectCard, type ProjectRow } from '@/components/dgf/project-card';
import { Empty, MonthlyColumns, PageHead, Section } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, dueIn, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { Activity, ArrowRight, BellRing, HandCoins, Landmark, LayoutDashboard } from 'lucide-react';

type Profile = 'dg' | 'directeur' | 'sous_directeur' | 'chef_projet' | 'suivi' | 'superviseur' | 'externe' | 'standard';
type Props = {
    profile: Profile;
    asOf: string;
    totals: {
        projects: number;
        active: number;
        envelope: string;
        disbursed: string;
        committed: string;
        rate: string | null;
        physical: number | null;
    };
    monthly: { period: string; label: string; value: number }[];
    deadlines: { projectId: number; code: string; title: string; kind: string; reference: string; date: string }[];
    alertCount: number;
    portfolio: ProjectRow[];
};

const TITLE: Record<Profile, string> = {
    dg: 'Portefeuille de l’État',
    directeur: 'Tableau de bord',
    sous_directeur: 'Tableau de bord',
    chef_projet: 'Mes projets',
    suivi: 'Suivi du portefeuille',
    superviseur: 'Vue consolidée',
    externe: 'Projets suivis',
    standard: 'Tableau de bord',
};

export default function Dashboard({ profile, asOf, totals, monthly, deadlines, alertCount, portfolio }: Props) {
    const env = Number(totals.envelope) || 0;
    const share = (v: string) => (env > 0 ? (Number(v) / env) * 100 : 0);
    const last = monthly.slice(-6);

    return (
        <AppLayout breadcrumbs={[{ title: 'Tableau de bord', href: '/dashboard' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={LayoutDashboard}
                    title={TITLE[profile]}
                    meta={<>Situation au {asOf} · montants en FCFA</>}
                    actions={
                        <Link
                            href="/projets"
                            className="dgf-btn inline-flex h-10 items-center gap-2 bg-[#27865B] px-4 text-sm font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,80,40,0.9)]"
                        >
                            Tous les projets <ArrowRight className="size-4" />
                        </Link>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Kpi
                        icon={Landmark}
                        tone="orange"
                        label={`Financements au ${asOf}`}
                        href="/projets"
                        value={moneyShort(totals.envelope)}
                        unit="FCFA"
                        note={`${totals.active} projet(s) actif(s) sur ${totals.projects}`}
                    >
                        <div className="flex h-2 overflow-hidden rounded-full bg-white ring-1 ring-[#F2D3B4]" aria-hidden>
                            <span className="bg-[#27865B]" style={{ width: `${share(totals.disbursed)}%` }} />
                            <span className="bg-[#F19A50]" style={{ width: `${Math.max(share(totals.committed) - share(totals.disbursed), 0)}%` }} />
                        </div>
                        <p className="text-dgf-muted mt-1.5 flex flex-wrap justify-between gap-x-2 text-[0.68rem]">
                            <span>
                                <i className="mr-1 inline-block size-2 rounded-full bg-[#27865B]" />
                                décaissé
                            </span>
                            <span>
                                <i className="mr-1 inline-block size-2 rounded-full bg-[#F19A50]" />
                                engagé
                            </span>
                            <span>
                                <i className="mr-1 inline-block size-2 rounded-full bg-white ring-1 ring-[#E3C9A8]" />
                                reste
                            </span>
                        </p>
                    </Kpi>
                    <Kpi
                        icon={HandCoins}
                        tone="green"
                        label={`Décaissé, cumul au ${asOf}`}
                        value={moneyShort(totals.disbursed)}
                        unit="FCFA"
                        note={
                            <>
                                soit <b className="text-[#1F6E4A]">{pct(totals.rate, 1)}</b> des financements
                            </>
                        }
                        aside={<Ring value={totals.rate === null ? null : Number(totals.rate)} color="#27865B" />}
                    >
                        <Spark points={last.map((m) => m.value)} from={last[0]?.label} to={last.at(-1)?.label} />
                    </Kpi>
                    <Kpi
                        icon={Activity}
                        tone="green"
                        label={`Exécution physique, PTBA ${asOf.slice(-4)}`}
                        value={totals.physical === null ? '—' : String(totals.physical).replace('.', ',')}
                        unit="%"
                        note="moyenne des activités de l’année"
                        aside={<Ring value={totals.physical} color="#1F6E4A" />}
                    />
                    <Kpi
                        icon={BellRing}
                        tone={alertCount ? 'alert' : 'green'}
                        label={`Alertes ouvertes au ${asOf}`}
                        href="/alertes"
                        value={alertCount}
                        note={alertCount ? 'à prendre en compte' : 'aucune en attente'}
                    >
                        <span
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.7rem] font-semibold',
                                alertCount ? 'bg-[#FDECEA] text-[#B42318]' : 'bg-[#EAF5EE] text-[#1F6E4A]',
                            )}
                        >
                            <span className={cn('size-1.5 rounded-full', alertCount ? 'bg-[#B42318]' : 'bg-[#27865B]')} />
                            {alertCount ? 'Voir les alertes' : 'Situation maîtrisée'}
                        </span>
                    </Kpi>
                </div>

                <section aria-labelledby="projects-title">
                    <h2 id="projects-title" className="dgf-eyebrow text-dgf-ink mb-3">
                        Projets
                    </h2>
                    {portfolio.length === 0 ? (
                        <Empty>Aucun projet dans votre périmètre.</Empty>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {portfolio.map((row) => (
                                <ProjectCard key={row.id} row={row} />
                            ))}
                        </div>
                    )}
                </section>

                <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                    <Section title="Décaissements par mois" aside="12 derniers mois">
                        <MonthlyColumns points={monthly} />
                    </Section>
                    <Section title="Prochaines échéances">
                        {deadlines.length === 0 ? (
                            <Empty>Aucune échéance dans les douze prochains mois.</Empty>
                        ) : (
                            <ol className="divide-dgf-rule -my-1 divide-y">
                                {deadlines.map((item, i) => {
                                    const overdue = new Date(item.date) < new Date();
                                    return (
                                        <li key={i}>
                                            <Link
                                                href={`/projets/${item.projectId}`}
                                                className="hover:bg-dgf-orange-wash grid grid-cols-[5.9rem_minmax(0,1fr)] gap-2 rounded-lg py-2.5"
                                            >
                                                <span className="dgf-num text-dgf-ink pt-0.5 text-sm font-semibold">{date(item.date)}</span>
                                                <span className="min-w-0">
                                                    <span className="text-dgf-ink block truncate text-sm">{item.kind}</span>
                                                    <span className="text-dgf-muted block truncate text-xs">
                                                        {item.code} ·{' '}
                                                        <span className={cn('font-semibold', overdue && 'text-dgf-danger')}>{dueIn(item.date)}</span>
                                                    </span>
                                                </span>
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ol>
                        )}
                    </Section>
                </div>
            </div>
        </AppLayout>
    );
}
