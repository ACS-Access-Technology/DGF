import AppLayout from '@/layouts/app-layout';
import { Link } from '@inertiajs/react';

const labels: Record<string, string> = {
    en_maturation: 'En maturation',
    signe: 'Signé',
    en_vigueur: 'En vigueur',
    en_execution: 'En exécution',
    suspendu: 'Suspendu',
    proroge: 'Prorogé',
    en_cloture: 'En clôture',
    cloture: 'Clôturé',
};

export default function Dashboard({ profile, period, byStatus, disbursed, remaining, bars, alerts, atRisk, projects, demo }: any) {
    const max = Math.max(...bars.map((bar: any) => Number(bar.amount)), 1);
    const title = {
        dg: 'Vue stratégique du portefeuille',
        directeur: 'Pilotage opérationnel',
        sous_directeur: 'Portefeuille de l’équipe',
        chef_projet: 'Projets affectés',
        suivi: 'Qualité des indicateurs',
        standard: 'Accueil',
    }[profile as string];

    return (
        <AppLayout breadcrumbs={[{ title: 'Tableau de bord', href: '/dashboard' }]}>
            <div className="flex flex-col gap-4 p-4">
                <div className="flex items-end justify-between">
                    <div>
                        <h1 className="text-dgf-ink text-xl font-semibold">{title}</h1>
                        <p className="text-dgf-muted text-sm">Période {period}</p>
                    </div>
                </div>
                <div className="grid gap-3 md:grid-cols-4">
                    <Stat label="Projets visibles" value={projects.length} />
                    <Stat label="Décaissé (contre-valeur FCFA)" value={disbursed} />
                    <Stat label="Reste à décaisser (contre-valeur FCFA)" value={remaining} />
                    <Stat label="Alertes ouvertes" value={alerts.length} />
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                    <section className="rounded-lg border bg-white p-4">
                        <h2 className="mb-3 text-sm font-semibold">Décaissements par projet</h2>
                        <div className="flex flex-col gap-2">
                            {bars.map((bar: any) => (
                                <Link key={bar.id} href={`/projets/${bar.id}`} className="grid grid-cols-[7rem_1fr_auto] items-center gap-2 text-sm">
                                    <span className="truncate">{bar.code}</span>
                                    <span className="bg-dgf-orange-soft h-2 rounded">
                                        <span className="bg-dgf-orange block h-2 rounded" style={{ width: `${(Number(bar.amount) / max) * 100}%` }} />
                                    </span>
                                    <span>{bar.label}</span>
                                </Link>
                            ))}
                            {bars.length === 0 && <p className="text-dgf-muted text-sm">Aucun projet dans votre périmètre.</p>}
                        </div>
                    </section>
                    <section className="rounded-lg border bg-white p-4">
                        <h2 className="mb-3 text-sm font-semibold">Répartition par statut</h2>
                        <ul className="space-y-1 text-sm">
                            {Object.entries(byStatus).map(([status, count]) => (
                                <li key={status} className="flex justify-between">
                                    <span>{labels[status] ?? status}</span>
                                    <span className="font-medium">{count as number}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>
                <section className="rounded-lg border bg-white p-4">
                    <h2 className="mb-3 text-sm font-semibold">Projets à risque et alertes</h2>
                    <ul className="space-y-2 text-sm">
                        {atRisk.map((project: any) => (
                            <li key={project.id}>
                                <Link href={`/projets/${project.id}`} className="text-dgf-orange font-medium">{project.code}</Link> — risque signalé
                            </li>
                        ))}
                        {alerts.map((alert: any) => (
                            <li key={alert.id}>
                                <Link href="/alertes" className="font-medium">{alert.project?.code ? `${alert.project.code} — ` : ''}{alert.subject}</Link> — {alert.message}
                            </li>
                        ))}
                        {alerts.length === 0 && atRisk.length === 0 && <li className="text-dgf-muted">Aucune alerte ouverte.</li>}
                    </ul>
                </section>
            </div>
        </AppLayout>
    );
}

function Stat({ label, value }: { label: string; value: string | number }) {
    return (
        <div className="rounded-lg border bg-white px-4 py-3">
            <p className="text-dgf-muted text-xs">{label}</p>
            <p className="text-dgf-ink mt-1 text-lg font-semibold">{value}</p>
        </div>
    );
}
