import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { router, useForm } from '@inertiajs/react';

const mailStatuses: Record<string, string> = {
    enregistre: 'Enregistré',
    impute: 'Imputé',
    en_circuit: 'En circuit',
    valide: 'Validé',
    rejete: 'Rejeté',
    clos: 'Clos',
};
const directions: Record<string, string> = { entrant: 'Entrant', sortant: 'Sortant', interne: 'Interne' };

export default function MailShow({ mail, users, canUpdate, canValidate, waitingFor }: any) {
    const assign = useForm({ user_id: '', instruction: '', due_on: '' });
    const act = useForm({ action: 'valider', reason: '' });
    return (
        <AppLayout breadcrumbs={[{ title: 'Courriers', href: '/courriers' }, { title: mail.number, href: '#' }]}>
            <div className="grid gap-4 p-4">
                <section className="rounded-lg border bg-white p-4">
                    <h1 className="text-xl font-semibold">{mail.subject}</h1>
                    <p className="text-dgf-muted text-sm">{mail.number} · {directions[mail.direction] ?? mail.direction} · {mailStatuses[mail.status] ?? mail.status} {mail.acknowledged_at ? '· accusé émis' : ''}</p>
                    <p className="mt-3 text-sm">{mail.body}</p>
                    {mail.status === 'valide' && <Button className="mt-3" onClick={() => router.post(`/courriers/${mail.id}/envoyer`)}>Enregistrer l’envoi</Button>}
                </section>
                {canUpdate && (
                    <form className="grid gap-2 rounded-lg border bg-white p-4 md:grid-cols-4" onSubmit={(event) => { event.preventDefault(); assign.post(`/courriers/${mail.id}/imputer`); }}>
                        <select className="rounded-md border px-2 py-1 text-sm" value={assign.data.user_id} onChange={(event) => assign.setData('user_id', event.target.value)}>
                            <option value="">Imputer à</option>
                            {users.map((user: any) => <option key={user.id} value={user.id}>{user.name}</option>)}
                        </select>
                        <input className="rounded-md border px-2 py-1 text-sm" placeholder="Instruction" value={assign.data.instruction} onChange={(event) => assign.setData('instruction', event.target.value)} />
                        <input type="date" className="rounded-md border px-2 py-1 text-sm" value={assign.data.due_on} onChange={(event) => assign.setData('due_on', event.target.value)} />
                        <Button size="sm">Imputer</Button>
                    </form>
                )}
                <section className="rounded-lg border bg-white p-4 text-sm">
                    <h2 className="mb-2 font-semibold">Circuit</h2>
                    {mail.workflow?.actions?.map((action: any) => <p key={action.id}>{action.action} — {action.user?.name} — {action.reason}</p>)}
                    {!mail.workflow && <p className="text-dgf-muted">Pas de circuit. Les courriers sortants en ouvrent un.</p>}
                    {waitingFor && <p className="text-dgf-muted">En attente de : {waitingFor}.</p>}
                    {canValidate && mail.workflow?.status === 'en_cours' && (
                        <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); act.post(`/circuits/${mail.workflow.id}`); }}>
                            <select className="rounded-md border px-2 py-1" value={act.data.action} onChange={(event) => act.setData('action', event.target.value)}>
                                <option value="valider">Valider</option>
                                <option value="rejeter">Rejeter</option>
                                <option value="retourner">Retourner</option>
                            </select>
                            <input className="rounded-md border px-2 py-1" placeholder="Motif si rejet ou retour" value={act.data.reason} onChange={(event) => act.setData('reason', event.target.value)} />
                            <Button size="sm">Décider</Button>
                        </form>
                    )}
                    <p className="text-dgf-muted mt-2 text-xs">La signature par certificat agréé n’est pas branchée.</p>
                </section>
            </div>
        </AppLayout>
    );
}
