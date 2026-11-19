import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { Link, router, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

const movementKinds: Record<string, string> = { disbursement: 'Décaissement', commitment: 'Engagement' };
const components: Record<string, string> = { operationnel: 'Opérationnel', financier: 'Financier', administratif: 'Administratif' };
const recommendationStatuses: Record<string, string> = { realisee: 'Réalisée', non_demarree: 'Non démarrée', en_cours: 'En cours' };
const severities: Record<string, string> = { haute: 'Haute', moyenne: 'Moyenne', faible: 'Faible' };

function money(value: string | number | null | undefined, currency = ''): string {
    if (value === null || value === undefined || value === '') {
        return '—';
    }
    const amount = Number(value);
    if (Number.isNaN(amount)) {
        return String(value);
    }
    const text = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);

    return currency ? `${text} ${currency}` : text;
}

function frDate(value?: string | null): string {
    if (!value) {
        return '—';
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Abidjan' }).format(date);
}

export default function ProjectShow({ project, statuses, transitions, canUpdate, canValidate, donors, currencies, categories, variance }: any) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Projets', href: '/projets' }, { title: project.code, href: `/projets/${project.id}` }]}>
            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold">{project.title}</h1>
                        <p className="text-dgf-muted text-sm">{project.code} · {statuses[project.status]} · {project.ministry?.label}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {canUpdate && <Button asChild variant="outline"><Link href={`/projets/${project.id}/modifier`}>Modifier</Link></Button>}
                        {canValidate && !project.validated_at && <Button onClick={() => router.post(`/projets/${project.id}/valider`)}>Valider la fiche</Button>}
                    </div>
                </div>
                {project.validated_at && <p className="bg-dgf-green-soft text-dgf-green rounded-md px-3 py-2 text-sm">Fiche validée. Une réouverture motivée est nécessaire pour la modifier.</p>}
                {canValidate && project.validated_at && <Reopen id={project.id} />}
                <section className="rounded-lg border bg-white p-4 text-sm">
                    <p>{project.description}</p>
                    <p className="mt-2">Écart PTBA (réalisé − prévu) : {money(variance.gap, 'FCFA')}. Prévu {money(variance.forecast, 'FCFA')}, réalisé {money(variance.actual, 'FCFA')}.</p>
                    <p className="text-dgf-muted mt-2">Le taux d’exécution physique pondéré n’est pas calculé : la pondération n’est pas précisée.</p>
                </section>
                {transitions.length > 0 && (canUpdate || canValidate) && (
                    <form className="flex items-center gap-2" onSubmit={(event) => { event.preventDefault(); const status = new FormData(event.currentTarget).get('status'); router.post(`/projets/${project.id}/statut`, { status }); }}>
                        <select name="status" className="rounded-md border px-3 py-2 text-sm">
                            {transitions.map((status: string) => <option key={status} value={status}>{statuses[status]}</option>)}
                        </select>
                        <Button type="submit" variant="outline">Changer le statut</Button>
                    </form>
                )}
                <Section title="Conventions">
                    {project.agreements.map((agreement: any) => (
                        <article key={agreement.id} className="mb-3 rounded-md border p-3 text-sm">
                            <p className="font-medium">{agreement.reference} · {agreement.donor?.label} · {money(agreement.amount_original, agreement.currency_code)}</p>
                            <p className="text-dgf-muted">Signature {frDate(agreement.signed_on)} · Mise en vigueur {frDate(agreement.effective_on)} · Limite {frDate(agreement.disbursement_deadline)}</p>
                            <ul className="mt-2">
                                {agreement.disbursements.map((row: any) => (
                                    <li key={row.id}>{movementKinds[row.kind] ?? row.kind} · {money(row.amount_original, row.currency_code)} · taux {row.rate} au {frDate(row.rate_date)} · {money(row.amount_xof, 'FCFA')} {row.source_locked ? '· import verrouillé' : ''}</li>
                                ))}
                            </ul>
                            {canUpdate && <DisbursementForm agreementId={agreement.id} />}
                            {canUpdate && <AmendmentForm agreementId={agreement.id} />}
                        </article>
                    ))}
                    {canUpdate && <AgreementForm projectId={project.id} donors={donors} currencies={currencies} />}
                </Section>
                <Section title="PTBA et activités">
                    {project.ptbas.map((ptba: any) => (
                        <div key={ptba.id} className="mb-2 text-sm">
                            <p className="font-medium">{ptba.year} · version {ptba.version}</p>
                            {ptba.activities.map((activity: any) => (
                                <p key={activity.id}>{activity.title} · prévu {money(activity.forecast_amount)} · réalisé {money(activity.actual_amount)} · taux saisi {activity.physical_rate ?? '—'}</p>
                            ))}
                        </div>
                    ))}
                    {canUpdate && <ActivityForm projectId={project.id} />}
                </Section>
                <Section title="Clôture">
                    {project.closure_checks.map((check: any) => (
                        <p key={check.id} className="text-sm">{components[check.component] ?? check.component} · {check.validated_at ? 'validé' : 'ouvert'}
                            {canValidate && !check.validated_at && <Button className="ml-2" size="sm" variant="outline" onClick={() => router.post(`/projets/${project.id}/cloture`, { component: check.component })}>Valider le volet</Button>}
                        </p>
                    ))}
                    {canUpdate && (
                        <form className="mt-2 flex gap-2" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); router.post(`/projets/${project.id}/achevement`, Object.fromEntries(new FormData(event.currentTarget))); }}>
                            <select name="document_id" className="rounded-md border px-2 py-1 text-sm" required>
                                <option value="">Rapport d’achèvement</option>
                                {project.documents.map((document: any) => <option key={document.id} value={document.id}>{document.title}</option>)}
                            </select>
                            <Input name="lessons" placeholder="Leçons apprises" />
                            <Button type="submit" size="sm">Rattacher</Button>
                        </form>
                    )}
                </Section>
                <Lists project={project} canUpdate={canUpdate} />
                <Section title="Documents liés">
                    {project.documents.map((document: any) => <p key={document.id}><Link className="text-dgf-orange-ink hover:underline" href={`/documents/${document.id}`}>{document.title}</Link></p>)}
                    {canUpdate && <DocumentForm projectId={project.id} categories={categories} />}
                </Section>
                <Comments comments={project.comments} type="project" id={project.id} />
            </div>
        </AppLayout>
    );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return <section className="rounded-lg border bg-white p-4"><h2 className="mb-3 font-semibold">{title}</h2>{children}</section>;
}

function Reopen({ id }: { id: number }) {
    const form = useForm({ reason: '' });
    return (
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); form.post(`/projets/${id}/reouvrir`); }}>
            <Input value={form.data.reason} onChange={(event) => form.setData('reason', event.target.value)} placeholder="Motif de réouverture" required />
            <Button variant="outline">Rouvrir</Button>
        </form>
    );
}

function DisbursementForm({ agreementId }: { agreementId: number }) {
    const form = useForm({ kind: 'disbursement', method: 'paiement_direct', amount_original: '', happened_on: '' });
    return (
        <form className="mt-2 grid gap-2 md:grid-cols-4" onSubmit={(event) => { event.preventDefault(); form.post(`/conventions/${agreementId}/mouvements`); }}>
            <select className="rounded-md border px-2 py-1 text-sm" value={form.data.kind} onChange={(event) => form.setData('kind', event.target.value)}>
                <option value="disbursement">Décaissement</option>
                <option value="commitment">Engagement</option>
            </select>
            <Input placeholder="Montant" value={form.data.amount_original} onChange={(event) => form.setData('amount_original', event.target.value)} />
            <Input type="date" value={form.data.happened_on} onChange={(event) => form.setData('happened_on', event.target.value)} />
            <Button size="sm">Ajouter</Button>
            {form.errors.amount_original && <p className="text-destructive col-span-4 text-xs">{form.errors.amount_original}</p>}
        </form>
    );
}

function AmendmentForm({ agreementId }: { agreementId: number }) {
    const form = useForm({ kind: 'avenant', amount_delta: '0', reason: '', signed_on: '' });
    return (
        <form className="mt-2 grid gap-2 md:grid-cols-4" onSubmit={(event) => { event.preventDefault(); form.post(`/conventions/${agreementId}/avenants`); }}>
            <select className="rounded-md border px-2 py-1 text-sm" value={form.data.kind} onChange={(event) => form.setData('kind', event.target.value)}>
                <option value="avenant">Avenant</option>
                <option value="reallocation">Réallocation</option>
                <option value="prorogation">Prorogation</option>
            </select>
            <Input placeholder="Delta de montant" value={form.data.amount_delta} onChange={(event) => form.setData('amount_delta', event.target.value)} />
            <Input placeholder="Motif" value={form.data.reason} onChange={(event) => form.setData('reason', event.target.value)} />
            <Button size="sm" variant="outline">Avenant</Button>
        </form>
    );
}

function AgreementForm({ projectId, donors, currencies }: any) {
    const form = useForm({ donor_id: '', reference: '', currency_code: 'XOF', amount_original: '', financing_type: 'pret', is_counterpart: false });
    return (
        <form className="mt-3 grid gap-2 md:grid-cols-4" onSubmit={(event) => { event.preventDefault(); form.post(`/projets/${projectId}/conventions`); }}>
            <select className="rounded-md border px-2 py-1 text-sm" value={form.data.donor_id} onChange={(event) => form.setData('donor_id', event.target.value)}>
                <option value="">Bailleur</option>
                {donors.map((donor: any) => <option key={donor.id} value={donor.id}>{donor.label}</option>)}
            </select>
            <Input placeholder="Référence" value={form.data.reference} onChange={(event) => form.setData('reference', event.target.value)} />
            <select className="rounded-md border px-2 py-1 text-sm" value={form.data.currency_code} onChange={(event) => form.setData('currency_code', event.target.value)}>
                {currencies.map((item: any) => <option key={item.code} value={item.code}>{item.code}</option>)}
            </select>
            <Input placeholder="Montant" value={form.data.amount_original} onChange={(event) => form.setData('amount_original', event.target.value)} />
            <Button size="sm">Ajouter la convention</Button>
        </form>
    );
}

function ActivityForm({ projectId }: { projectId: number }) {
    const form = useForm({ year: new Date().getFullYear(), title: '', forecast_amount: '', actual_amount: '', physical_rate: '' });
    return (
        <form className="mt-2 grid gap-2 md:grid-cols-5" onSubmit={(event) => { event.preventDefault(); form.post(`/projets/${projectId}/activites`); }}>
            <Input value={form.data.year} onChange={(event) => form.setData('year', Number(event.target.value))} />
            <Input placeholder="Activité" value={form.data.title} onChange={(event) => form.setData('title', event.target.value)} />
            <Input placeholder="Prévu" value={form.data.forecast_amount} onChange={(event) => form.setData('forecast_amount', event.target.value)} />
            <Input placeholder="Réalisé" value={form.data.actual_amount} onChange={(event) => form.setData('actual_amount', event.target.value)} />
            <Button size="sm">Ajouter</Button>
        </form>
    );
}

function DocumentForm({ projectId, categories }: any) {
    const form = useForm({ project_id: projectId, category: categories[0], title: '', files: [] as File[] });
    return (
        <form className="mt-3 grid gap-2" onSubmit={(event) => { event.preventDefault(); form.post('/documents', { forceFormData: true }); }}>
            <Input placeholder="Titre du document" value={form.data.title} onChange={(event) => form.setData('title', event.target.value)} />
            <select className="rounded-md border px-2 py-1 text-sm" value={form.data.category} onChange={(event) => form.setData('category', event.target.value)}>
                {categories.map((category: string) => <option key={category}>{category}</option>)}
            </select>
            <input type="file" multiple onChange={(event) => form.setData('files', Array.from(event.target.files ?? []))} />
            <p className="text-dgf-muted text-xs">Contrôle antivirus simulé — démonstration. L’OCR n’est pas branché.</p>
            <Button size="sm">Déposer</Button>
        </form>
    );
}

function Lists({ project, canUpdate }: any) {
    const risk = useForm({ nature: '', severity: 'moyenne', suspension_risk: false });
    const recommendation = useForm({ source: 'DSEPPP', label: '', status: 'non_demarree' });
    const logical = useForm({ name: '', target: '', actual: '' });
    return (
        <Section title="Risques, recommandations et cadre logique">
            {project.risks.map((item: any) => <p key={item.id} className="text-sm">{item.nature} · {severities[item.severity] ?? item.severity}</p>)}
            {project.recommendations.map((item: any) => <p key={item.id} className="text-sm">{item.label} · {recommendationStatuses[item.status] ?? item.status}</p>)}
            {project.logical_indicators.map((item: any) => <p key={item.id} className="text-sm">{item.name} · cible {money(item.target)} · réalisé {money(item.actual)}</p>)}
            {canUpdate && (
                <div className="mt-3 grid gap-2">
                    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); risk.post(`/projets/${project.id}/elements/risk`); }}><Input placeholder="Risque" value={risk.data.nature} onChange={(event) => risk.setData('nature', event.target.value)} /><Button size="sm" variant="outline">Risque</Button></form>
                    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); recommendation.post(`/projets/${project.id}/elements/recommendation`); }}><Input placeholder="Recommandation" value={recommendation.data.label} onChange={(event) => recommendation.setData('label', event.target.value)} /><Button size="sm" variant="outline">Recommandation</Button></form>
                    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); logical.post(`/projets/${project.id}/elements/logical`); }}><Input placeholder="Indicateur de cadre logique" value={logical.data.name} onChange={(event) => logical.setData('name', event.target.value)} /><Button size="sm" variant="outline">Cadre logique</Button></form>
                </div>
            )}
        </Section>
    );
}

function Comments({ comments, type, id }: any) {
    const form = useForm({ commentable_type: type, commentable_id: id, body: '' });
    return (
        <Section title="Commentaires">
            {comments.map((comment: any) => <p key={comment.id} className="text-sm"><strong>{comment.user?.name}</strong> — {comment.body}</p>)}
            <form className="mt-2 flex gap-2" onSubmit={(event) => { event.preventDefault(); form.post('/commentaires'); }}>
                <Input value={form.data.body} onChange={(event) => form.setData('body', event.target.value)} placeholder="Commentaire" />
                <Button size="sm" variant="outline">Publier</Button>
            </form>
        </Section>
    );
}
