import { DashboardFocus, type Focus } from '@/components/dgf/dashboard-focus';
import { DecisionsCard, DonorsCard, type Overview, SituationTiles, StateCard } from '@/components/dgf/overview';
import { ProjectGrid, type ProjectRow } from '@/components/dgf/project-card';
import { GlobeAction } from '@/components/dgf/globe';
import { Empty, MonthlyColumns, PageHead, Section } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { dueIn, moneyShort } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { ArrowRight, LayoutDashboard, PenLine, TrendingUp } from 'lucide-react';

type Profile = 'dg' | 'directeur' | 'sous_directeur' | 'chef_projet' | 'suivi' | 'superviseur' | 'ugp' | 'ptf' | 'ministere' | 'externe' | 'standard';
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
    focus: Focus;
    portfolio: ProjectRow[];
    overview: Overview;
    canIndicators: boolean;
};

const TITLE: Record<Profile, string> = {
    dg: 'Tous les portefeuilles',
    directeur: 'Tableau de bord',
    sous_directeur: 'Tableau de bord',
    chef_projet: 'Mes projets',
    suivi: 'Suivi du portefeuille',
    superviseur: 'Vue consolidée',
    ugp: 'Mon projet',
    ptf: 'Projets financés',
    ministere: 'Projets du secteur',
    externe: 'Projets suivis',
    standard: 'Tableau de bord',
};

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function byAttention(a: ProjectRow, b: ProjectRow): number {
    const rank = (row: ProjectRow) => (row.deadlineStatus === 'depassee' || row.attention === 'critique' ? 0 : row.attention === 'haute' || row.deadlineStatus === 'anticipation' ? 1 : 2);
    return rank(a) - rank(b) || a.code.localeCompare(b.code);
}
const DECIDERS: Profile[] = ['dg', 'directeur', 'sous_directeur'];

/**
 * Dashboard of the static mock-up, the same composition for every profile (owner request of 30/11/2026): what waits
 * for the user, the state of the projects, the overall situation, the ten indicators and the profile's own blocks,
 * whether money follows the calendar, disbursements by month, next deadlines and projects by donor.
 */
export default function Dashboard({ profile, asOf, totals, monthly, deadlines, focus, portfolio, overview, canIndicators }: Props) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Tableau de bord', href: '/dashboard' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={LayoutDashboard}
                    title={TITLE[profile]}
                    meta={
                        <>
                            {portfolio.length} projet(s), {moneyShort(totals.envelope)} FCFA de financements. Situation au {asOf}.
                        </>
                    }
                    actions={
                        <>
                            {profile === 'ugp' ? (
                                <Link href="/reporting" className="dgf-btn inline-flex h-10 items-center gap-2 bg-[#27865B] px-4 text-sm font-bold text-white">
                                    <PenLine className="size-4" /> Saisir l’avancement du mois
                                </Link>
                            ) : (
                                <Link href="/projets" className="dgf-btn inline-flex h-10 items-center gap-2 bg-[#27865B] px-4 text-sm font-bold text-white">
                                    Tous les projets <ArrowRight className="size-4" />
                                </Link>
                            )}
                        </>
                    }
                    globe={
                        canIndicators ? (
                            <GlobeAction href="/indicateurs" label="Voir les 10 indicateurs" short="Indicateurs" icon={<TrendingUp className="size-4 text-[#27865B]" />} />
                        ) : undefined
                    }
                />

                <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                    <DecisionsCard tabs={overview.decisions} canDecide={DECIDERS.includes(profile)} />
                    <StateCard states={overview.states} markers={overview.markers} />
                </div>

                <SituationTiles s={overview.situation} asOf={asOf} />

                <Section
                    title={profile === 'chef_projet' || profile === 'ugp' ? 'Mes projets' : 'Projets du portefeuille'}
                    aside={
                        <Link href="/projets" className="dgf-link">
                            Les {portfolio.length} projets
                        </Link>
                    }
                >
                    {portfolio.length === 0 ? (
                        <Empty>Aucun projet dans votre périmètre.</Empty>
                    ) : (
                        <ProjectGrid rows={portfolio.slice().sort(byAttention).slice(0, 4)} />
                    )}
                </Section>

                <DashboardFocus profile={profile} focus={focus} />

                <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                    <Section title="Décaissements par mois" aside="12 derniers mois, en FCFA">
                        <MonthlyColumns points={monthly} />
                    </Section>
                    <Section title="Prochaines échéances">
                        {deadlines.length === 0 ? (
                            <Empty>Aucune échéance dans les douze prochains mois.</Empty>
                        ) : (
                            <ol className="-my-1 divide-y divide-[#EFEEEA] dark:divide-white/10">
                                {deadlines.map((item, i) => {
                                    const overdue = new Date(item.date) < new Date();
                                    return (
                                        <li key={i}>
                                            <Link href={`/projets/${item.projectId}`} className="grid grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-3 py-2.5 hover:bg-[#F3F5F3] dark:hover:bg-white/5">
                                                <span className="flex flex-col items-center rounded-[5px] bg-[#F1F2F4] py-1 leading-tight dark:bg-white/10">
                                                    <b className="dgf-num text-dgf-ink text-lg">{item.date.slice(8, 10)}</b>
                                                    <small className="text-dgf-muted text-[0.68rem]">{MONTHS[Number(item.date.slice(5, 7)) - 1]}</small>
                                                </span>
                                                <span className="min-w-0">
                                                    <span className="text-dgf-ink block truncate text-sm font-semibold">{item.kind}</span>
                                                    <span className="text-dgf-muted block truncate text-xs">
                                                        {item.title} ·{' '}
                                                        <span className={cn('font-semibold', overdue && 'text-[#C2560F]')}>{dueIn(item.date)}</span>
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

                <DonorsCard rows={overview.donors} />
            </div>
        </AppLayout>
    );
}
