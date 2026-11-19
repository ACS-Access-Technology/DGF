import AppLayout from '@/layouts/app-layout';
import { Link } from '@inertiajs/react';

export default function SearchPage({ q, projects, documents }: any) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Recherche', href: '/recherche' }]}>
            <div className="grid gap-4 p-4 md:grid-cols-2">
                <section className="rounded-lg border bg-white p-4">
                    <h1 className="mb-2 font-semibold">Projets pour « {q} »</h1>
                    {projects.map((project: any) => <p key={project.id}><Link className="text-dgf-orange-ink hover:underline" href={`/projets/${project.id}`}>{project.code} — {project.title}</Link></p>)}
                </section>
                <section className="rounded-lg border bg-white p-4">
                    <h2 className="mb-2 font-semibold">Documents</h2>
                    {documents.map((document: any) => <p key={document.id}><Link className="text-dgf-orange-ink hover:underline" href={`/documents/${document.id}`}>{document.title}</Link></p>)}
                </section>
            </div>
        </AppLayout>
    );
}
