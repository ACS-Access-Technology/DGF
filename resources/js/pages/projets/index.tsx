import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { Link, router } from '@inertiajs/react';

export default function ProjectsIndex({ projects, filters, statuses, sectors, ministries, canCreate }: any) {
    const set = (key: string, value: string) => router.get('/projets', { ...filters, [key]: value }, { preserveState: true, replace: true });

    return (
        <AppLayout breadcrumbs={[{ title: 'Projets', href: '/projets' }]}>
            <div className="flex flex-col gap-4 p-4">
                <div className="flex items-center justify-between">
                    <h1 className="text-xl font-semibold">Projets et programmes</h1>
                    <div className="flex gap-2">
                        <a className="border-dgf-line rounded-md border px-3 py-2 text-sm" href={`/projets?export=csv`}>
                            Exporter CSV
                        </a>
                        {canCreate && (
                            <Button asChild>
                                <Link href="/projets/creer">Nouveau projet</Link>
                            </Button>
                        )}
                    </div>
                </div>
                <div className="grid gap-2 md:grid-cols-4">
                    <input className="rounded-md border px-3 py-2 text-sm" defaultValue={filters.q ?? ''} placeholder="Code ou intitulé" onBlur={(event) => set('q', event.target.value)} />
                    <select className="rounded-md border px-3 py-2 text-sm" value={filters.status ?? ''} onChange={(event) => set('status', event.target.value)}>
                        <option value="">Tous les statuts</option>
                        {Object.entries(statuses).map(([value, label]) => (
                            <option key={value} value={value}>{label as string}</option>
                        ))}
                    </select>
                    <select className="rounded-md border px-3 py-2 text-sm" value={filters.sector_id ?? ''} onChange={(event) => set('sector_id', event.target.value)}>
                        <option value="">Tous les secteurs</option>
                        {sectors.map((item: any) => <option key={item.id} value={item.id}>{item.label}</option>)}
                    </select>
                    <select className="rounded-md border px-3 py-2 text-sm" value={filters.ministry_id ?? ''} onChange={(event) => set('ministry_id', event.target.value)}>
                        <option value="">Tous les ministères</option>
                        {ministries.map((item: any) => <option key={item.id} value={item.id}>{item.label}</option>)}
                    </select>
                </div>
                <div className="overflow-hidden rounded-lg border bg-white">
                    <table className="w-full text-sm">
                        <thead className="bg-dgf-orange-soft text-left">
                            <tr>
                                <th className="px-3 py-2">Code</th>
                                <th className="px-3 py-2">Intitulé</th>
                                <th className="px-3 py-2">Statut</th>
                                <th className="px-3 py-2">Ministère</th>
                                <th className="px-3 py-2">Secteur</th>
                            </tr>
                        </thead>
                        <tbody>
                            {projects.data.map((project: any) => (
                                <tr key={project.id} className="border-t">
                                    <td className="px-3 py-2">
                                        <Link className="text-dgf-orange font-medium" href={`/projets/${project.id}`}>{project.code}</Link>
                                    </td>
                                    <td className="px-3 py-2">{project.title}</td>
                                    <td className="px-3 py-2">{statuses[project.status]}</td>
                                    <td className="px-3 py-2">{project.ministry?.label}</td>
                                    <td className="px-3 py-2">{project.sector?.label}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
