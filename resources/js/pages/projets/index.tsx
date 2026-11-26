import { ProjectCard, type ProjectRow } from '@/components/dgf/project-card';
import { Empty, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { moneyShort, pct } from '@/lib/dgf';
import { Link } from '@inertiajs/react';
import { Briefcase, Download, Plus } from 'lucide-react';

type Props = {
    rows: ProjectRow[];
    summary: { projects: number; envelope: string; disbursed: string; financial: string | null };
    canCreate: boolean;
};

export default function ProjectsIndex({ rows, summary, canCreate }: Props) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Projets', href: '/projets' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={Briefcase}
                    title="Projets"
                    meta={
                        <>
                            {summary.projects} projet(s) · {moneyShort(summary.envelope)} FCFA de financements · {pct(summary.financial, 1)} décaissé
                        </>
                    }
                    actions={
                        <>
                            <a href="/projets?export=csv" className="inline-flex h-10 items-center gap-2 rounded-full bg-white/85 px-4 text-sm font-semibold text-dgf-ink shadow-sm hover:bg-white">
                                <Download className="size-4" /> Exporter
                            </a>
                            {canCreate && (
                                <Link href="/projets/creer" className="dgf-btn inline-flex h-10 items-center gap-2 bg-[#27865B] px-4 text-sm font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,80,40,0.9)]">
                                    <Plus className="size-4" /> Nouveau projet
                                </Link>
                            )}
                        </>
                    }
                />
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
