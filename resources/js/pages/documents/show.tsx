import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { useForm } from '@inertiajs/react';

export default function DocumentShow({ document, canUpdate, previewable }: any) {
    const version = useForm({ version_label: 'V2', file: null as File | null });
    const share = useForm({ days: 7 });
    const latest = document.versions[document.versions.length - 1];
    return (
        <AppLayout breadcrumbs={[{ title: 'Documents', href: '/documents' }, { title: document.title, href: '#' }]}>
            <div className="grid gap-4 p-4 lg:grid-cols-[1fr_280px]">
                <section className="rounded-lg border bg-white p-4">
                    <h1 className="text-xl font-semibold">{document.title}</h1>
                    <p className="text-dgf-muted text-sm">{document.folder} · conservation {document.retention_years ?? '—'} ans · {document.archive_state}</p>
                    <p className="mt-2 text-sm">Contrôle antivirus : simulation de démonstration, pas une analyse réelle.</p>
                    {previewable && latest && (
                        <iframe title="Prévisualisation" className="mt-4 h-[70vh] w-full rounded border" src={`/versions/${latest.id}/fichier`} />
                    )}
                </section>
                <aside className="flex flex-col gap-3">
                    <section className="rounded-lg border bg-white p-4 text-sm">
                        <h2 className="mb-2 font-semibold">Versions</h2>
                        {document.versions.map((item: any) => (
                            <p key={item.id}><a className="text-dgf-orange" href={`/versions/${item.id}/fichier`}>{item.version_label}</a> · {item.hash.slice(0, 12)}</p>
                        ))}
                    </section>
                    {canUpdate && (
                        <form className="rounded-lg border bg-white p-4" onSubmit={(event) => { event.preventDefault(); version.post(`/documents/${document.id}/versions`, { forceFormData: true }); }}>
                            <input className="mb-2 w-full rounded-md border px-2 py-1 text-sm" value={version.data.version_label} onChange={(event) => version.setData('version_label', event.target.value)} />
                            <input type="file" onChange={(event) => version.setData('file', event.target.files?.[0] ?? null)} />
                            <Button className="mt-2" size="sm">Nouvelle version</Button>
                        </form>
                    )}
                    <form className="rounded-lg border bg-white p-4" onSubmit={(event) => { event.preventDefault(); share.post(`/documents/${document.id}/partage`); }}>
                        <input type="number" className="w-full rounded-md border px-2 py-1 text-sm" value={share.data.days} onChange={(event) => share.setData('days', Number(event.target.value))} />
                        <Button className="mt-2" size="sm" variant="outline">Lien interne</Button>
                    </form>
                </aside>
            </div>
        </AppLayout>
    );
}
