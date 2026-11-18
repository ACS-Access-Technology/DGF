import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { Link, router, useForm } from '@inertiajs/react';

const mailStatuses: Record<string, string> = {
    enregistre: 'Enregistré',
    impute: 'Imputé',
    en_circuit: 'En circuit',
    valide: 'Validé',
    rejete: 'Rejeté',
    clos: 'Clos',
};

export default function Mails({ mails, filters, canCreate, stats }: any) {
    const form = useForm({ direction: 'entrant', subject: '', sender: '', priority: 'normale', confidentiality: 'standard', body: '' });
    return (
        <AppLayout breadcrumbs={[{ title: 'Courriers', href: '/courriers' }]}>
            <div className="flex flex-col gap-4 p-4">
                <h1 className="text-xl font-semibold">Courriers et e-parapheur</h1>
                <div className="grid gap-3 md:grid-cols-3">
                    <Stat label="En attente" value={stats.attente} />
                    <Stat label="En circuit" value={stats.circuit} />
                    <Stat label="Clos ou validés" value={stats.clos} />
                </div>
                <form onSubmit={(event) => { event.preventDefault(); router.get('/courriers', { q: new FormData(event.currentTarget).get('q'), direction: new FormData(event.currentTarget).get('direction') }); }} className="flex flex-wrap gap-2">
                    <input name="q" defaultValue={filters.q ?? ''} className="min-w-0 flex-1 rounded-md border px-3 py-2 text-sm" placeholder="Numéro ou objet" />
                    <select name="direction" defaultValue={filters.direction ?? ''} className="rounded-md border px-3 py-2 text-sm">
                        <option value="">Tous</option>
                        <option value="entrant">Entrant</option>
                        <option value="sortant">Sortant</option>
                        <option value="interne">Interne</option>
                    </select>
                    <Button variant="outline">Filtrer</Button>
                </form>
                {canCreate && (
                    <form className="grid gap-2 rounded-lg border bg-white p-4 md:grid-cols-3" onSubmit={(event) => { event.preventDefault(); form.post('/courriers'); }}>
                        <select className="rounded-md border px-2 py-1 text-sm" value={form.data.direction} onChange={(event) => form.setData('direction', event.target.value)}>
                            <option value="entrant">Entrant</option>
                            <option value="sortant">Sortant</option>
                            <option value="interne">Interne</option>
                        </select>
                        <input className="rounded-md border px-2 py-1 text-sm" placeholder="Expéditeur" value={form.data.sender} onChange={(event) => form.setData('sender', event.target.value)} />
                        <input className="rounded-md border px-2 py-1 text-sm" placeholder="Objet" value={form.data.subject} onChange={(event) => form.setData('subject', event.target.value)} />
                        <Button size="sm">Enregistrer</Button>
                    </form>
                )}
                <div className="rounded-lg border bg-white">
                    {mails.data.map((mail: any) => (
                        <Link key={mail.id} href={`/courriers/${mail.id}`} className="flex flex-wrap justify-between gap-x-3 border-t px-3 py-2 text-sm first:border-t-0">
                            <span className="min-w-0 flex-1 break-words">{mail.number} — {mail.subject}</span>
                            <span className="shrink-0 text-dgf-muted">{mailStatuses[mail.status] ?? mail.status}</span>
                        </Link>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}

function Stat({ label, value }: { label: string; value: number }) {
    return <div className="rounded-lg border bg-white px-4 py-3"><p className="text-dgf-muted text-xs">{label}</p><p className="text-lg font-semibold">{value}</p></div>;
}
