import AppLayout from '@/layouts/app-layout';

export default function Planned({ module }: { module: { label: string; lot: string; key: string } }) {
    return (
        <AppLayout breadcrumbs={[{ title: module.label, href: `/modules/${module.key}` }]}>
            <div className="mx-auto max-w-2xl p-6">
                <p className="bg-dgf-orange-soft text-dgf-ink inline-block rounded-full px-3 py-1 text-xs font-medium">Planifié · lot {module.lot}</p>
                <h1 className="mt-3 text-2xl font-semibold">{module.label}</h1>
                <p className="text-dgf-muted mt-3 text-sm">
                    Ce module figure au cahier des charges et n’est pas encore opérationnel. Aucune saisie n’est proposée ici, pour ne pas laisser croire qu’un traitement métier est disponible.
                </p>
            </div>
        </AppLayout>
    );
}
