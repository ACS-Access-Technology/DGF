import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { Link, router } from '@inertiajs/react';

export default function Alerts({ alerts, rules, canConfigure }: any) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Alertes', href: '/alertes' }]}>
            <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_280px]">
                <section className="rounded-lg border bg-white">
                    {alerts.map((alert: any) => (
                        <article key={alert.id} className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3 text-sm">
                            <div className="min-w-0 flex-1">
                                <p className="font-medium">{alert.subject}</p>
                                <p>{alert.message}</p>
                                <p className="text-dgf-muted">{alert.project?.code} · {alert.status}</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {alert.project && <Link className="text-dgf-orange-ink hover:underline" href={`/projets/${alert.project.id}`}>Fiche</Link>}
                                <Button size="sm" variant="outline" onClick={() => router.post(`/alertes/${alert.id}`, { status: 'prise_en_compte' })}>Prendre en compte</Button>
                                <Button size="sm" variant="outline" onClick={() => router.post(`/alertes/${alert.id}`, { status: 'traitee' })}>Traiter</Button>
                            </div>
                        </article>
                    ))}
                    {alerts.length === 0 && <p className="text-dgf-muted p-4 text-sm">Aucune alerte.</p>}
                </section>
                <aside className="rounded-lg border bg-white p-4 text-sm">
                    <h2 className="mb-2 font-semibold">Règles</h2>
                    {rules.map((rule: any) => <p key={rule.id}>{rule.label} · {rule.lead_days} j · seuil {rule.threshold ?? '—'}</p>)}
                    {!canConfigure && <p className="text-dgf-muted mt-2">Le paramétrage est réservé à l’administration.</p>}
                </aside>
            </div>
        </AppLayout>
    );
}
