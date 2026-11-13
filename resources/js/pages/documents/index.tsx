import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { Link, router, useForm } from '@inertiajs/react';

export default function DocumentsIndex({ documents, filters, categories, projects, canCreate }: any) {
    const form = useForm({ project_id: '', category: categories[0], title: '', files: [] as File[] });
    return (
        <AppLayout breadcrumbs={[{ title: 'Documents', href: '/documents' }]}>
            <div className="flex flex-col gap-4 p-4">
                <h1 className="text-xl font-semibold">Gestion documentaire</h1>
                <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); router.get('/documents', { q: new FormData(event.currentTarget).get('q') }); }}>
                    <input name="q" defaultValue={filters.q ?? ''} className="rounded-md border px-3 py-2 text-sm" placeholder="Titre, mot-clé, catégorie" />
                    <Button type="submit" variant="outline">Rechercher</Button>
                </form>
                {canCreate && (
                    <form className="grid gap-2 rounded-lg border bg-white p-4 md:grid-cols-4" onSubmit={(event) => { event.preventDefault(); form.post('/documents', { forceFormData: true }); }}>
                        <select className="rounded-md border px-2 py-1 text-sm" value={form.data.project_id} onChange={(event) => form.setData('project_id', event.target.value)}>
                            <option value="">Projet</option>
                            {projects.map((project: any) => <option key={project.id} value={project.id}>{project.code}</option>)}
                        </select>
                        <select className="rounded-md border px-2 py-1 text-sm" value={form.data.category} onChange={(event) => form.setData('category', event.target.value)}>
                            {categories.map((category: string) => <option key={category}>{category}</option>)}
                        </select>
                        <input className="rounded-md border px-2 py-1 text-sm" placeholder="Titre" value={form.data.title} onChange={(event) => form.setData('title', event.target.value)} />
                        <input type="file" multiple onChange={(event) => form.setData('files', Array.from(event.target.files ?? []))} />
                        <p className="text-dgf-muted text-xs md:col-span-4">Contrôle antivirus simulé — démonstration. Aucun antivirus réel n’analyse le fichier.</p>
                        <Button size="sm">Déposer</Button>
                    </form>
                )}
                <div className="overflow-hidden rounded-lg border bg-white">
                    <table className="w-full text-sm">
                        <tbody>
                            {documents.data.map((document: any) => (
                                <tr key={document.id} className="border-t">
                                    <td className="px-3 py-2"><Link className="text-dgf-orange" href={`/documents/${document.id}`}>{document.title}</Link></td>
                                    <td className="px-3 py-2">{document.category}</td>
                                    <td className="px-3 py-2">{document.project?.code}</td>
                                    <td className="px-3 py-2">{document.scan_status === 'controle_simule' ? 'Contrôle simulé' : document.scan_status}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
