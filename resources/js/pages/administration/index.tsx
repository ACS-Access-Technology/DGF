import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { useForm } from '@inertiajs/react';

export default function Admin({ users, roles, requests, referentials, types, rates, jobs, workflows, interfaces, canManage }: any) {
    const user = useForm({ name: '', email: '', password: '', role_code: 'chef_projet', scope_type: 'global', scope_id: '', status: 'active' });
    const item = useForm({ type: 'bailleur', code: '', label: '', valid_from: '', valid_to: '' });
    const rate = useForm({ currency_code: 'EUR', rate: '', effective_on: '' });
    const request = useForm({ name: '', email: '', role_code: 'ugp', scope_type: 'project', motivation: '' });
    const banner = useForm({ title: '', body: '' });
    return (
        <AppLayout breadcrumbs={[{ title: 'Administration', href: '/administration' }]}>
            <div className="grid gap-4 p-4">
                <div className="flex items-center justify-between">
                    <h1 className="text-xl font-semibold">Administration</h1>
                    <a className="text-sm" href="/administration/habilitations.csv">Revue des habilitations</a>
                    <a className="text-sm" href="/administration/audit">Journal d’audit</a>
                </div>
                <section className="rounded-lg border bg-white p-4 text-sm">
                    <h2 className="mb-2 font-semibold">Comptes</h2>
                    {users.map((account: any) => <p key={account.id}>{account.name} · {account.email} · {account.status} · {account.assignments.map((assignment: any) => assignment.role_code).join(', ')}</p>)}
                    {canManage && (
                        <form className="mt-3 grid gap-2 md:grid-cols-3" onSubmit={(event) => { event.preventDefault(); user.post('/administration/utilisateurs'); }}>
                            <Input placeholder="Nom" value={user.data.name} onChange={(event) => user.setData('name', event.target.value)} />
                            <Input placeholder="Email" value={user.data.email} onChange={(event) => user.setData('email', event.target.value)} />
                            <Input placeholder="Mot de passe" value={user.data.password} onChange={(event) => user.setData('password', event.target.value)} />
                            <select className="rounded-md border px-2 py-1" value={user.data.role_code} onChange={(event) => user.setData('role_code', event.target.value)}>
                                {Object.entries(roles).map(([code, role]: any) => <option key={code} value={code}>{role.name}</option>)}
                            </select>
                            <Button size="sm">Créer</Button>
                        </form>
                    )}
                </section>
                <section className="rounded-lg border bg-white p-4 text-sm">
                    <h2 className="mb-2 font-semibold">Demandes d’accès</h2>
                    {requests.map((row: any) => <p key={row.id}>{row.name} · {row.role_code} · {row.status}</p>)}
                    {canManage && (
                        <form className="mt-2 grid gap-2 md:grid-cols-3" onSubmit={(event) => { event.preventDefault(); request.post('/administration/demandes'); }}>
                            <Input placeholder="Nom" value={request.data.name} onChange={(event) => request.setData('name', event.target.value)} />
                            <Input placeholder="Email" value={request.data.email} onChange={(event) => request.setData('email', event.target.value)} />
                            <Button size="sm">Demander</Button>
                        </form>
                    )}
                </section>
                <section className="rounded-lg border bg-white p-4 text-sm">
                    <h2 className="mb-2 font-semibold">Référentiels</h2>
                    <a href="/administration/referentiels.csv">Exporter</a>
                    <ul className="mt-2 max-h-48 overflow-auto">{referentials.map((row: any) => <li key={row.id}>{types[row.type] ?? row.type} · {row.code} · {row.label}</li>)}</ul>
                    {canManage && (
                        <form className="mt-2 grid gap-2 md:grid-cols-4" onSubmit={(event) => { event.preventDefault(); item.post('/administration/referentiels'); }}>
                            <select className="rounded-md border px-2 py-1" value={item.data.type} onChange={(event) => item.setData('type', event.target.value)}>
                                {Object.entries(types).map(([code, label]) => <option key={code} value={code}>{label as string}</option>)}
                            </select>
                            <Input placeholder="Code" value={item.data.code} onChange={(event) => item.setData('code', event.target.value)} />
                            <Input placeholder="Libellé" value={item.data.label} onChange={(event) => item.setData('label', event.target.value)} />
                            <Button size="sm">Ajouter</Button>
                        </form>
                    )}
                </section>
                <section className="rounded-lg border bg-white p-4 text-sm">
                    <h2 className="mb-2 font-semibold">Taux de change</h2>
                    {rates.map((row: any) => <p key={row.id}>{row.currency_code} · {row.rate} · {row.effective_on}</p>)}
                    {canManage && (
                        <form className="mt-2 flex gap-2" onSubmit={(event) => { event.preventDefault(); rate.post('/administration/taux'); }}>
                            <Input value={rate.data.currency_code} onChange={(event) => rate.setData('currency_code', event.target.value)} />
                            <Input value={rate.data.rate} onChange={(event) => rate.setData('rate', event.target.value)} />
                            <Input type="date" value={rate.data.effective_on} onChange={(event) => rate.setData('effective_on', event.target.value)} />
                            <Button size="sm">Enregistrer</Button>
                        </form>
                    )}
                </section>
                <section className="rounded-lg border bg-white p-4 text-sm">
                    <h2 className="mb-2 font-semibold">Interfaces et tâches</h2>
                    {interfaces.map((row: any) => <p key={row.name}>{row.name} · {row.status}</p>)}
                    {jobs.map((job: any) => <p key={job.id}>{job.name} · {job.status} · {job.message}</p>)}
                    {workflows.map((flow: any) => <p key={flow.id}>{flow.name} · {flow.steps.length} étape(s)</p>)}
                </section>
                {canManage && (
                    <form className="rounded-lg border bg-white p-4" onSubmit={(event) => { event.preventDefault(); banner.post('/administration/annonce'); }}>
                        <h2 className="mb-2 font-semibold">Message de maintenance</h2>
                        <Input className="mb-2" placeholder="Titre" value={banner.data.title} onChange={(event) => banner.setData('title', event.target.value)} />
                        <Input placeholder="Message" value={banner.data.body} onChange={(event) => banner.setData('body', event.target.value)} />
                        <Button className="mt-2" size="sm">Publier</Button>
                    </form>
                )}
            </div>
        </AppLayout>
    );
}
