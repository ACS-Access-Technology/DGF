import AppLayout from '@/layouts/app-layout';
import { Link, router } from '@inertiajs/react';

export default function Indicators({ indicators, values, projects, period }: any) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Indicateurs', href: '/indicateurs' }]}>
            <div className="flex flex-col gap-4 p-4">
                <div className="flex items-center justify-between">
                    <h1 className="text-xl font-semibold">Indicateurs — {period}</h1>
                    <a className="rounded-md border px-3 py-2 text-sm" href={`/indicateurs?period=${period}&export=csv`}>Exporter CSV</a>
                </div>
                <form onSubmit={(event) => { event.preventDefault(); router.get('/indicateurs', { period: new FormData(event.currentTarget).get('period') }); }}>
                    <input name="period" defaultValue={period} className="rounded-md border px-3 py-2 text-sm" />
                    <button className="ml-2 text-sm">Appliquer</button>
                </form>
                <div className="overflow-auto rounded-lg border bg-white">
                    <table className="w-full text-sm">
                        <thead className="bg-dgf-orange-soft">
                            <tr>
                                <th className="px-3 py-2 text-left">Indicateur</th>
                                {projects.map((project: any) => <th key={project.id} className="px-3 py-2 text-left"><Link href={`/projets/${project.id}`}>{project.code}</Link></th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {indicators.map((indicator: any) => (
                                <tr key={indicator.id} className="border-t">
                                    <td className="px-3 py-2">
                                        <p className="font-medium">{indicator.code} · {indicator.label}</p>
                                        <p className="text-dgf-muted text-xs">{indicator.formula}</p>
                                    </td>
                                    {projects.map((project: any) => {
                                        const value = values.find((item: any) => item.indicator_id === indicator.id && item.scope_id === project.id);
                                        return <td key={project.id} className="px-3 py-2">{value?.value ?? value?.note ?? '—'}</td>;
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
