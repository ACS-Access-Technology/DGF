import { CountUp } from '@/components/dgf/count-up';
import { ProjectCard, type ProjectRow } from '@/components/dgf/project-card';
import { Empty, ExecutionBar, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { Briefcase, Download, Plus } from 'lucide-react';
import { type ReactNode } from 'react';

type Props = {
    rows: ProjectRow[];
    summary: {
        projects: number;
        preparation: number;
        execution: number;
        risk: number;
        envelope: string;
        committed: string;
        disbursed: string;
        remaining: string;
        financial: string | null;
        physical: number | null;
        counterpart: string;
    };
    canCreate: boolean;
};

export default function ProjectsIndex({ rows, summary: s, canCreate }: Props) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Projets', href: '/projets' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={Briefcase}
                    title="Portefeuille des projets"
                    meta={<>{s.projects} projet(s) dans votre périmètre · contre-valeur FCFA</>}
                    actions={
                        <>
                            <a
                                href="/projets?export=csv"
                                className="text-dgf-ink inline-flex h-10 items-center gap-2 rounded-full bg-white/85 px-4 text-sm font-semibold shadow-sm hover:bg-white"
                            >
                                <Download className="size-4" /> Exporter
                            </a>
                            {canCreate && (
                                <Link
                                    href="/projets/creer"
                                    className="dgf-btn inline-flex h-10 items-center gap-2 bg-[#27865B] px-4 text-sm font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,80,40,0.9)]"
                                >
                                    <Plus className="size-4" /> Nouveau projet
                                </Link>
                            )}
                        </>
                    }
                />

                {/* Financing ribbon: one coloured band, not four cards (projects not yet closed) */}
                <section
                    aria-label="Chiffres clés du portefeuille"
                    className="grid grid-cols-[auto_minmax(0,1fr)] gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFF1E5] via-[#FFF6EE] to-[#EAF5EE] p-5 ring-1 ring-[#F2D3B4] dark:from-[#E98735]/15 dark:via-white/5 dark:to-[#27865B]/15 dark:ring-white/10"
                >
                    <div className="flex items-center gap-5">
                        <Ring value={s.financial === null ? null : Number(s.financial)} color="#E98735" label="Exécution financière" />
                        <Ring value={s.physical} color="#27865B" label="Exécution physique" sub="moyenne indicative" />
                    </div>
                    <div className="grid min-w-0 gap-3">
                        <div className="grid grid-cols-4 gap-3">
                            <Figure label="Financements" value={moneyShort(s.envelope)} />
                            <Figure label="Engagé" value={moneyShort(s.committed)} />
                            <Figure label="Décaissé" value={moneyShort(s.disbursed)} tone="green" />
                            <Figure label="Reste à décaisser" value={moneyShort(s.remaining)} />
                        </div>
                        <ExecutionBar ceiling={Number(s.envelope)} disbursed={Number(s.disbursed)} committed={Number(s.committed)} />
                        <div className="flex flex-wrap gap-2 text-xs">
                            <Chip>{s.projects} projets</Chip>
                            <Chip>{s.preparation} en préparation</Chip>
                            <Chip>{s.execution} en vigueur ou en exécution</Chip>
                            <Chip tone="alert">{s.risk} suspendus ou à risque</Chip>
                            {Number(s.counterpart) > 0 && <Chip tone="green">Contrepartie de l’État : {moneyShort(s.counterpart)} FCFA</Chip>}
                        </div>
                    </div>
                </section>

                {rows.length === 0 ? (
                    <Empty>Aucun projet dans votre périmètre.</Empty>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {rows.map((row) => (
                            <ProjectCard key={row.id} row={row} />
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}

function Ring({ value, color, label, sub }: { value: number | null; color: string; label: string; sub?: string }) {
    const r = 34;
    const c = 2 * Math.PI * r;
    const v = value === null ? 0 : Math.min(value, 100) / 100;
    return (
        <figure className="flex flex-col items-center gap-1.5 text-center">
            <svg viewBox="0 0 84 84" className="size-24" role="img" aria-label={`${label} : ${pct(value, 1)}`}>
                <circle cx="42" cy="42" r={r} fill="none" className="stroke-white dark:stroke-white/10" strokeWidth="9" />
                <circle
                    cx="42"
                    cy="42"
                    r={r}
                    fill="none"
                    stroke={color}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${v * c} ${c}`}
                    transform="rotate(-90 42 42)"
                />
                <text x="42" y="47" textAnchor="middle" fontSize="16" fontWeight="700" className="fill-[#273142] dark:fill-white">
                    {value === null ? '—' : <CountUp svg value={`${Math.round(value)}%`} />}
                </text>
            </svg>
            <figcaption className="text-dgf-ink text-xs leading-tight font-semibold">
                {label}
                {sub && <span className="text-dgf-muted block font-normal">{sub}</span>}
            </figcaption>
        </figure>
    );
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: 'green' }) {
    return (
        <div className="min-w-0 rounded-2xl bg-white/80 px-3 py-2.5 dark:bg-white/5">
            <p className="text-dgf-muted text-[0.68rem] font-semibold tracking-wide uppercase">{label}</p>
            <p
                className={cn(
                    'dgf-num font-serif text-xl font-bold break-words',
                    tone === 'green' ? 'text-[#1F6E4A] dark:text-[#7ED3A6]' : 'text-dgf-ink',
                )}
            >
                <CountUp value={value} /> <span className="text-dgf-muted text-xs font-medium">FCFA</span>
            </p>
        </div>
    );
}

function Chip({ children, tone }: { children: ReactNode; tone?: 'alert' | 'green' }) {
    return (
        <span
            className={cn(
                'rounded-full px-2.5 py-1 font-semibold',
                tone === 'alert'
                    ? 'bg-dgf-danger-soft text-dgf-danger'
                    : tone === 'green'
                      ? 'bg-dgf-green-soft text-dgf-green-ink dark:bg-[#27865B]/20'
                      : 'text-dgf-ink bg-white/80 dark:bg-white/10',
            )}
        >
            {children}
        </span>
    );
}
