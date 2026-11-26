import { AlertCard, type AlertCardData } from '@/components/dgf/alert-card';
import { type AttentionItem, type Level, LevelBadge } from '@/components/dgf/attention';
import { Btn, Field, SelectInput, Tabs, TextInput } from '@/components/dgf/form';
import { Empty, ExecutionBar, PageHead, Section } from '@/components/dgf/registre';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { date, dueIn, money, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, Briefcase, ClipboardCheck, FileText, Landmark, LayoutList, Target } from 'lucide-react';
import { FormEvent, type ReactNode, useState } from 'react';

const movementKinds: Record<string, string> = { disbursement: 'Décaissement', commitment: 'Engagement' };
const components: Record<string, string> = {
    operationnel: 'Opérationnel et technique',
    financier: 'Financier et comptable',
    administratif: 'Administratif et institutionnel',
};
const recommendationStatuses: Record<string, string> = {
    realisee: 'Réalisée',
    non_demarree: 'Non démarrée',
    en_cours: 'En cours',
    abandonnee: 'Abandonnée',
};
const severities: Record<string, string> = { haute: 'Haute', moyenne: 'Moyenne', faible: 'Faible' };
const conditionStatuses: Record<string, string> = {
    a_faire: 'À faire',
    ouverte: 'À faire',
    en_cours: 'En cours',
    satisfaite: 'Satisfaite',
    levee: 'Satisfaite',
    non_applicable: 'Non applicable',
};
const circuits: Record<string, string> = { national: 'Circuit national', compte_special: 'Compte spécial', paiement_direct: 'Paiement direct' };
const requestKinds: Record<string, string> = { suspension: 'Suspension', prorogation: 'Prorogation', annulation: 'Annulation' };
const stages: Record<string, string> = {
    dao: 'Dossier d’appel d’offres',
    publication: 'Publication',
    ouverture: 'Ouverture des offres',
    evaluation: 'Évaluation',
    attribution: 'Attribution',
    approbation: 'Approbation',
    notification: 'Notification',
    execution: 'Exécution',
};

type TabKey = 'synthese' | 'financement' | 'execution' | 'documents' | 'cloture';
const TAB_KEYS: TabKey[] = ['synthese', 'financement', 'execution', 'documents', 'cloture'];
type Phase = {
    key: string;
    label: string;
    date: string | null;
    dateLabel: string | null;
    state: 'passee' | 'en_cours' | 'a_venir';
    missing: string[];
};
type Summary = {
    rate: string | null;
    physical: number | null;
    deadline: string | null;
    deadlineStatus: string;
    envelope: string;
    disbursed: string;
    committed: string;
    remaining: string;
    risks: number;
    highRisks: number;
    openRecommendations: number;
    attention: Level | null;
    items: (AttentionItem & Partial<Pick<AlertCardData, 'alertId' | 'module' | 'status' | 'remindedAt'>>)[];
    responsible: string | null;
    programme: string | null;
    ugp: string | null;
};

type Num = string | number;
type Ref = { id: number; label: string };
type Named = { name: string } | null;
type Doc = { id: number; title: string; category: string | null; versions: { id: number }[] };
type Condition = {
    id: number;
    category: string | null;
    title: string;
    responsible: string | null;
    status: string;
    due_on: string | null;
    satisfied_on: string | null;
};
type Movement = {
    id: number;
    kind: string;
    happened_on: string | null;
    amount_original: Num;
    currency_code: string;
    rate: Num | null;
    amount_xof: Num;
};
type Agreement = {
    id: number;
    reference: string;
    is_counterpart: boolean;
    payment_circuit: string | null;
    currency_code: string;
    amount_original: Num;
    signed_on: string | null;
    effective_on: string | null;
    disbursement_deadline: string | null;
    closing_on: string | null;
    donor: Ref | null;
    amendments: { amount_delta: Num }[];
    disbursements: Movement[];
    conditions: Condition[];
};
type Activity = {
    id: number;
    title: string;
    responsible: string | null;
    due_on: string | null;
    forecast_amount: Num | null;
    actual_amount: Num | null;
    physical_rate: Num | null;
};
type Risk = {
    id: number;
    nature: string;
    suspension_risk: boolean;
    action: string | null;
    severity: string;
    responsible: string | null;
    due_on: string | null;
};
type Recommendation = { id: number; label: string; source: string | null; responsible: string | null; status: string; due_on: string | null };
type ClosureCheck = { id: number; component: string; responsible: string | null; checklist: { done: boolean }[] | null; validated_at: string | null };
type Comment = { id: number; body: string; user: Named };
type Project = {
    id: number;
    code: string;
    title: string;
    status: string;
    description: string | null;
    starts_on: string | null;
    ends_on: string | null;
    validated_at: string | null;
    completion_document_id: number | null;
    lessons: string | null;
    ministry: Ref | null;
    sector: Ref | null;
    stakeholders: { id: number; name: string; role: string | null; organization: string | null; contact: string | null }[];
    agreements: Agreement[];
    ptbas: { id: number; year: number; activities: Activity[] }[];
    logical_indicators: { id: number; name: string; target: Num | null; actual: Num | null }[];
    recommendations: Recommendation[];
    risks: Risk[];
    closure_checks: ClosureCheck[];
    documents: Doc[];
    comments: Comment[];
};
type StatusRequest = {
    id: number;
    kind: string;
    reason: string;
    effective_on: string;
    created_at: string;
    decision: string | null;
    decided_at: string | null;
    decision_note: string | null;
    requester: Named;
    decider: Named;
};
type HistoryEntry = { id: number; action: string; created_at: string; after: { status?: string } | null; user: Named };
type Market = {
    id: number;
    reference: string;
    title: string;
    stage: string;
    physical_rate: Num | null;
    no_objections: { answered_on: string | null }[];
};
type CounterpartMonth = { month: number; need_xof: Num; budgeted_xof: Num; mobilized_xof: Num };
type ExpenditureFile = {
    reference: string;
    object: string;
    amount: number;
    status: string;
    paidOn: string | null;
    pending: { code: string; action: string; actor: string; target: number | null; elapsed: number; late: boolean } | null;
};
type Ptba = { year: number; planned: number; actual: number; financialRate: number | null; physical: number | null; weighted: boolean } | null;
type Closure = { opensOn: string | null; remaining: string | null; rates: { financial: number; physical: number } };
type Currency = { id: number; code: string; label: string };
type Props = {
    project: Project;
    summary: Summary;
    statuses: Record<string, string>;
    transitions: string[];
    canUpdate: boolean;
    canValidate: boolean;
    donors: Ref[];
    currencies: Currency[];
    categories: string[];
    phases: Phase[];
    missingFields: string[];
    ptba: Ptba;
    statusRequests: StatusRequest[];
    history: HistoryEntry[];
    markets: Market[];
    counterpart: CounterpartMonth[];
    expenditures: ExpenditureFile[];
    canRequestStatus: boolean;
    closure: Closure;
};

const clean = (s: string | null | undefined) => (s ?? 'Non renseigné').replace(/\s*[—(]\s*(démonstration|fictif)\)?\s*$/u, '');
const late = (d: string | null | undefined) => !!d && new Date(d.slice(0, 10)) < new Date(new Date().toDateString());
const monthsTo = (d: string | null) => (d ? (new Date(d).getTime() - Date.now()) / (30.44 * 86400000) : null);

export default function ProjectShow(props: Props) {
    const {
        project,
        summary,
        statuses,
        transitions,
        canUpdate,
        canValidate,
        donors,
        currencies,
        categories,
        phases,
        missingFields,
        ptba,
        statusRequests,
        history,
        markets,
        counterpart,
        expenditures,
        canRequestStatus,
        closure,
    } = props;
    const s = summary;
    const initial = (typeof window !== 'undefined' ? window.location.hash.slice(1) : '') as TabKey;
    const [tab, setTabState] = useState<TabKey>(TAB_KEYS.includes(initial) ? initial : 'synthese');
    const setTab = (key: TabKey) => {
        setTabState(key);
        window.history.replaceState(window.history.state, '', `#${key}`);
    };
    const months = monthsTo(s.deadline);
    const deadlineTone = months === null ? '' : months > 12 ? 'text-dgf-green-ink' : months >= 6 ? 'text-dgf-orange-ink' : 'text-dgf-danger';
    const lateRecos = project.recommendations.filter((r) => late(r.due_on) && !['realisee', 'abandonnee'].includes(r.status)).length;
    const openRisks = project.risks.length;
    const special = statusRequests.find(
        (r) =>
            r.decision === 'validee' &&
            ['suspension', 'prorogation'].includes(r.kind) &&
            ((r.kind === 'suspension' && project.status === 'suspendu') || (r.kind === 'prorogation' && project.status === 'proroge')),
    );
    const complete = missingFields.length === 0;

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Projets', href: '/projets' },
                { title: project.code, href: `/projets/${project.id}` },
            ]}
        >
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={Briefcase}
                    eyebrow={`${project.code} · ${statuses[project.status] ?? project.status}`}
                    title={clean(project.title)}
                    meta={
                        <>
                            {clean(project.ministry?.label)}
                            {s.programme && <> · {clean(s.programme)}</>}
                            {s.responsible && <> · Chargé de portefeuille : {s.responsible}</>}
                        </>
                    }
                    actions={
                        <>
                            <Link
                                href="/projets"
                                className="text-dgf-ink inline-flex h-10 items-center gap-2 rounded-full bg-white/85 px-4 text-sm font-semibold shadow-sm hover:bg-white"
                            >
                                <ArrowLeft className="size-4" /> Projets
                            </Link>
                            {canUpdate && (
                                <Button asChild variant="outline">
                                    <Link href={`/projets/${project.id}/modifier`}>Modifier</Link>
                                </Button>
                            )}
                        </>
                    }
                />

                {!project.validated_at && (
                    <div
                        role="status"
                        className={cn(
                            'flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm',
                            complete ? 'bg-dgf-green-soft text-dgf-green-ink' : 'bg-dgf-orange-soft text-dgf-orange-ink',
                        )}
                    >
                        <p>
                            {complete ? (
                                'Fiche complète, en attente de validation par le Directeur DSEPPP.'
                            ) : (
                                <>
                                    Fiche à valider. Champs manquants : <b>{missingFields.join(', ')}</b>.
                                </>
                            )}
                        </p>
                        {/* the validation sits with what it validates, not in the page header */}
                        {canValidate && (
                            <Button
                                size="sm"
                                disabled={!complete}
                                title={complete ? undefined : 'Compléter d’abord les champs manquants'}
                                onClick={() =>
                                    window.confirm('Valider la fiche ? Elle ne pourra plus être modifiée sans réouverture motivée.') &&
                                    router.post(`/projets/${project.id}/valider`)
                                }
                            >
                                Valider la fiche
                            </Button>
                        )}
                    </div>
                )}

                <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" aria-label="Situation du projet">
                    <Fact
                        label="Exécution physique"
                        note={
                            ptba
                                ? `PTBA ${ptba.year}, ${ptba.weighted ? 'pondéré par les montants (méthode en attente de validation DSEPPP)' : 'moyenne simple, en attente de validation DSEPPP'}`
                                : `Non renseigné : PTBA ${new Date().getFullYear()} non saisi`
                        }
                    >
                        <Meter value={ptba?.physical ?? null} tone="green" />
                    </Fact>
                    <Fact
                        label={`Exécution financière au ${new Date().toLocaleDateString('fr-FR')}`}
                        note={`${moneyShort(s.disbursed)} décaissés sur ${moneyShort(s.envelope)} FCFA`}
                    >
                        <p className="dgf-num text-dgf-ink font-serif text-2xl font-bold">{s.rate === null ? 'Non calculable' : pct(s.rate)}</p>
                        <div className="mt-2">
                            <ExecutionBar compact ceiling={Number(s.envelope)} disbursed={Number(s.disbursed)} committed={Number(s.committed)} />
                        </div>
                    </Fact>
                    <Fact label="Date limite de décaissement" note={s.deadline ? dueIn(s.deadline) : 'Non renseignée : saisir la convention'}>
                        <p className={cn('dgf-num font-serif text-2xl font-bold', deadlineTone || 'text-dgf-ink')}>
                            {s.deadline ? date(s.deadline) : 'Non renseignée'}
                        </p>
                    </Fact>
                    <Fact label="Risques et recommandations" alert={lateRecos > 0 || s.highRisks > 0}>
                        <p className="text-dgf-ink text-sm font-semibold">
                            {openRisks} risque{openRisks > 1 ? 's' : ''} ouvert{openRisks > 1 ? 's' : ''} · {lateRecos} recommandation
                            {lateRecos > 1 ? 's' : ''} en retard
                        </p>
                    </Fact>
                </section>

                <Lifecycle phases={phases} status={project.status} special={special} />

                <Section title="Actions en attente" aside={s.attention ? <LevelBadge level={s.attention} /> : undefined}>
                    {s.items.length === 0 ? (
                        <Empty>Aucune alerte ni action en attente sur ce projet.</Empty>
                    ) : (
                        <div className="grid gap-3">
                            {s.items.map((item, i) => (
                                <AlertCard
                                    key={i}
                                    a={{
                                        alertId: item.alertId ?? null,
                                        level: item.level,
                                        title: item.title,
                                        detail: item.detail,
                                        responsible: item.responsible,
                                        actionDue: item.date,
                                        module: item.module ?? null,
                                        status: item.status ?? undefined,
                                        remindedAt: item.remindedAt ?? null,
                                    }}
                                />
                            ))}
                        </div>
                    )}
                </Section>

                <Tabs<TabKey>
                    label="Sections de la fiche projet"
                    value={tab}
                    onChange={setTab}
                    tabs={[
                        { key: 'synthese', label: 'Vue d’ensemble', icon: LayoutList },
                        { key: 'financement', label: 'Financement', icon: Landmark, count: project.agreements.length },
                        { key: 'execution', label: 'Exécution et suivi', icon: Target },
                        { key: 'documents', label: 'Dossier', icon: FileText, count: project.documents.length },
                        { key: 'cloture', label: 'Clôture', icon: ClipboardCheck },
                    ]}
                />

                <div role="tabpanel" className="grid gap-5">
                    {tab === 'synthese' && (
                        <>
                            <Section title="Fiche d’identité">
                                {project.description && (
                                    <p className="text-dgf-ink mb-4 text-sm break-words whitespace-pre-line">{project.description}</p>
                                )}
                                <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                                    <Item label="Code">{project.code}</Item>
                                    <Item label="Programme">{clean(s.programme)}</Item>
                                    <Item label="Ministère de tutelle">{clean(project.ministry?.label)}</Item>
                                    <Item label="Secteur">{clean(project.sector?.label)}</Item>
                                    <Item label="Unité de gestion">{clean(s.ugp)}</Item>
                                    <Item label="Chargé de portefeuille DSEPPP">{s.responsible ?? 'Non renseigné'}</Item>
                                    <Item label="Bailleurs">
                                        {[...new Set(project.agreements.filter((a) => !a.is_counterpart).map((a) => clean(a.donor?.label)))].join(
                                            ', ',
                                        ) || 'Non renseigné'}
                                    </Item>
                                    <Item label="Période">
                                        {date(project.starts_on)} → {date(project.ends_on)}
                                    </Item>
                                </dl>
                                {project.stakeholders.length > 0 && (
                                    <ul className="border-dgf-rule mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2 lg:grid-cols-3">
                                        {project.stakeholders.map((p) => (
                                            <li key={p.id} className="text-sm">
                                                <b className="break-words">{p.name}</b>
                                                <span className="text-dgf-muted block text-xs break-words">
                                                    {[p.role, p.organization, p.contact].filter(Boolean).join(' · ')}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </Section>
                            <div className="grid gap-5 lg:grid-cols-2">
                                <Section title="Synthèse PTBA">
                                    {ptba ? (
                                        <p className="text-sm">
                                            PTBA {ptba.year} exécuté à{' '}
                                            <b className="dgf-num">
                                                {ptba.financialRate === null ? 'non calculable (prévu non renseigné)' : pct(ptba.financialRate)}
                                            </b>{' '}
                                            ({moneyShort(ptba.actual)} réalisés sur {moneyShort(ptba.planned)} prévus).
                                        </p>
                                    ) : (
                                        <p className="text-dgf-muted text-sm">Non renseigné : PTBA {new Date().getFullYear()} non saisi.</p>
                                    )}
                                </Section>
                                <StatusBlock
                                    project={project}
                                    transitions={transitions}
                                    statuses={statuses}
                                    canUpdate={canUpdate}
                                    canValidate={canValidate}
                                    canRequest={canRequestStatus}
                                />
                            </div>
                            <Section title="Historique">
                                {history.length === 0 && statusRequests.length === 0 ? (
                                    <Empty>Aucune opération enregistrée.</Empty>
                                ) : (
                                    <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                                        {statusRequests.map((r) => (
                                            <li key={`r${r.id}`} className="py-2">
                                                <b>{requestKinds[r.kind]}</b> déclarée par {r.requester?.name ?? 'non renseigné'} le{' '}
                                                {date(r.created_at)} : {r.reason}
                                                <span className="text-dgf-muted block text-xs">
                                                    {r.decision
                                                        ? `${r.decision === 'validee' ? 'Validée' : 'Rejetée'} par ${r.decider?.name} le ${date(r.decided_at)}${r.decision_note ? ` : ${r.decision_note}` : ''}`
                                                        : 'En attente de validation'}
                                                </span>
                                            </li>
                                        ))}
                                        {history.map((h) => (
                                            <li key={h.id} className="py-2">
                                                {HISTORY[h.action] ?? h.action}
                                                {h.after?.status && ` : ${statuses[h.after.status] ?? h.after.status}`}
                                                <span className="text-dgf-muted block text-xs">
                                                    {h.user?.name ?? 'Système'} · {date(h.created_at)}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </Section>
                        </>
                    )}

                    {tab === 'financement' && (
                        <Financing
                            project={project}
                            canUpdate={canUpdate}
                            donors={donors}
                            currencies={currencies}
                            counterpart={counterpart}
                            expenditures={expenditures}
                        />
                    )}

                    {tab === 'execution' && (
                        <>
                            <Section title="Activités du PTBA" aside={ptba ? `exécution physique ${pct(ptba.physical)}` : undefined}>
                                {project.ptbas.length === 0 && <Empty>Non renseigné : PTBA {new Date().getFullYear()} non saisi.</Empty>}
                                {project.ptbas.map((p) => (
                                    <div key={p.id} className="mb-4 overflow-x-auto last:mb-0">
                                        <p className="mb-2 text-sm font-semibold">PTBA {p.year}</p>
                                        <table className="w-full min-w-[640px] text-sm">
                                            <thead>
                                                <tr className="border-dgf-line text-dgf-muted border-b text-left text-[0.68rem] uppercase">
                                                    <th className="py-1.5 pr-3 font-semibold">Activité</th>
                                                    <th className="py-1.5 pr-3 font-semibold">Responsable</th>
                                                    <th className="py-1.5 pr-3 font-semibold">Échéance</th>
                                                    <th className="py-1.5 pr-3 text-right font-semibold">Prévu</th>
                                                    <th className="py-1.5 pr-3 text-right font-semibold">Réalisé</th>
                                                    <th className="py-1.5 font-semibold">Avancement</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-dgf-rule divide-y">
                                                {p.activities.map((a) => (
                                                    <tr key={a.id}>
                                                        <td className="py-1.5 pr-3 break-words">{a.title}</td>
                                                        <td className="text-dgf-muted py-1.5 pr-3 text-xs">{a.responsible ?? 'Non renseigné'}</td>
                                                        <td
                                                            className={cn(
                                                                'py-1.5 pr-3 whitespace-nowrap',
                                                                late(a.due_on) &&
                                                                    Number(a.physical_rate ?? 0) < 100 &&
                                                                    'text-dgf-danger font-semibold',
                                                            )}
                                                        >
                                                            {date(a.due_on)}
                                                        </td>
                                                        <td className="dgf-num py-1.5 pr-3 text-right">{moneyShort(a.forecast_amount)}</td>
                                                        <td className="dgf-num py-1.5 pr-3 text-right">{moneyShort(a.actual_amount)}</td>
                                                        <td className="py-1.5">
                                                            <Meter
                                                                value={a.physical_rate === null ? null : Number(a.physical_rate)}
                                                                tone="green"
                                                                small
                                                            />
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ))}
                                {canUpdate && <ActivityForm projectId={project.id} />}
                            </Section>
                            <Section
                                title="Marchés du projet"
                                aside={
                                    <Link href="/marches" className="dgf-link">
                                        Passation et ANO
                                    </Link>
                                }
                            >
                                {markets.length === 0 ? (
                                    <Empty>Aucun marché saisi.</Empty>
                                ) : (
                                    <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                                        {markets.map((m) => {
                                            const pending = m.no_objections.filter((a) => !a.answered_on);
                                            return (
                                                <li key={m.id} className="grid gap-1 py-2.5 md:grid-cols-[minmax(0,1fr)_12rem_14rem]">
                                                    <span className="min-w-0">
                                                        <b>{m.reference}</b> · {m.title}
                                                    </span>
                                                    <span className="text-dgf-muted text-xs">{stages[m.stage] ?? m.stage}</span>
                                                    <span
                                                        className={cn(
                                                            'text-xs',
                                                            pending.length ? 'text-dgf-orange-ink font-semibold' : 'text-dgf-muted',
                                                        )}
                                                    >
                                                        {pending.length ? `${pending.length} ANO en attente` : 'Aucun ANO en attente'}
                                                        {m.physical_rate !== null && ` · ${pct(m.physical_rate)} réalisés`}
                                                    </span>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </Section>
                            <div className="grid gap-5 lg:grid-cols-2">
                                <LogicalFramework project={project} canUpdate={canUpdate} />
                                <div />
                            </div>
                            <RisksAndRecommendations project={project} canUpdate={canUpdate} />
                        </>
                    )}

                    {tab === 'documents' && (
                        <div className="grid gap-5 lg:grid-cols-2">
                            <Section title="Documents du projet" aside="versions conservées">
                                {project.documents.length === 0 && <Empty>Aucun document.</Empty>}
                                <ul className="divide-dgf-rule -my-1 divide-y">
                                    {project.documents.map((d) => {
                                        const version = d.versions.at(-1);
                                        return (
                                            <li key={d.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                                                <span className="min-w-0">
                                                    <Link
                                                        href={`/documents/${d.id}`}
                                                        className="text-dgf-ink hover:text-dgf-orange-ink block font-medium break-words"
                                                    >
                                                        {d.title}
                                                    </Link>
                                                    <span className="text-dgf-muted text-xs">
                                                        {String(d.category ?? '').replaceAll('_', ' ')} · {d.versions.length} version(s)
                                                    </span>
                                                </span>
                                                {version && (
                                                    <a href={`/versions/${version.id}/fichier`} className="dgf-link shrink-0 text-xs">
                                                        Télécharger
                                                    </a>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                                {canUpdate && <DocumentForm projectId={project.id} categories={categories} />}
                            </Section>
                            <div className="grid content-start gap-5">
                                {project.status === 'en_maturation' && (
                                    <Section
                                        title="Maturité du projet"
                                        aside={
                                            <Link href="/projets/preparation" className="dgf-link">
                                                Préparation et démarrage
                                            </Link>
                                        }
                                    >
                                        <p className="text-dgf-muted text-sm">
                                            Études APS, APD et DAO, EIES, plan de réinstallation et emprises : la check-list se tient dans le module
                                            Préparation et démarrage.
                                        </p>
                                    </Section>
                                )}
                                <Comments comments={project.comments} type="project" id={project.id} />
                            </div>
                        </div>
                    )}

                    {tab === 'cloture' && (
                        <Section
                            title="Clôture"
                            aside={
                                <Link href="/projets/echeances/cloture" className="dgf-link">
                                    Clôture et capitalisation
                                </Link>
                            }
                        >
                            <p
                                className={cn(
                                    'mb-3 text-sm',
                                    closure.rates.financial >= 100 && closure.rates.physical >= 100 ? 'text-dgf-green-ink' : 'text-dgf-orange-ink',
                                )}
                            >
                                Exécution financière <b>{pct(closure.rates.financial)}</b> · exécution physique <b>{pct(closure.rates.physical)}</b> :
                                100 % requis pour clôturer le projet.
                            </p>
                            {project.closure_checks.length === 0 ? (
                                <Empty>
                                    {closure.opensOn
                                        ? closure.remaining
                                            ? `La procédure de clôture s’ouvrira le ${date(closure.opensOn)}, dans ${closure.remaining}.`
                                            : `La procédure de clôture est ouverte depuis le ${date(closure.opensOn)}.`
                                        : 'Non calculable : date limite de décaissement non saisie.'}
                                </Empty>
                            ) : (
                                <ul className="grid gap-3 md:grid-cols-3">
                                    {project.closure_checks.map((c) => {
                                        const list = c.checklist ?? [];
                                        return (
                                            <li
                                                key={c.id}
                                                className={cn(
                                                    'rounded-2xl border p-4 text-sm',
                                                    c.validated_at ? 'bg-dgf-green-soft border-[#CFE6D9] dark:bg-[#27865B]/15' : 'border-dgf-line',
                                                )}
                                            >
                                                <b>{components[c.component] ?? c.component}</b>
                                                <span className="text-dgf-muted block text-xs">
                                                    {c.responsible ?? 'Responsable non renseigné'} · {list.filter((i) => i.done).length} /{' '}
                                                    {list.length}
                                                </span>
                                                <span className="mt-2 block text-xs font-semibold">
                                                    {c.validated_at ? `Validé le ${date(c.validated_at)}` : 'À valider'}
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                            {canUpdate && (
                                <form
                                    className="border-dgf-rule mt-4 flex flex-wrap gap-2 border-t pt-4"
                                    onSubmit={(event: FormEvent<HTMLFormElement>) => {
                                        event.preventDefault();
                                        router.post(`/projets/${project.id}/achevement`, Object.fromEntries(new FormData(event.currentTarget)));
                                    }}
                                >
                                    <select
                                        name="document_id"
                                        className="rounded-md border px-2 py-1 text-sm dark:bg-transparent"
                                        required
                                        aria-label="Rapport d’achèvement"
                                        defaultValue={project.completion_document_id ?? ''}
                                    >
                                        <option value="">Rapport d’achèvement</option>
                                        {project.documents.map((d) => (
                                            <option key={d.id} value={d.id}>
                                                {d.title}
                                            </option>
                                        ))}
                                    </select>
                                    <Input name="lessons" placeholder="Leçons apprises" className="max-w-sm" defaultValue={project.lessons ?? ''} />
                                    <Button type="submit" size="sm">
                                        Rattacher
                                    </Button>
                                </form>
                            )}
                        </Section>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}

const HISTORY: Record<string, string> = {
    'project.create': 'Création de la fiche',
    'project.update': 'Modification de la fiche',
    'project.status': 'Changement de statut',
    'project.validate': 'Validation de la fiche',
    'project.reopen': 'Réouverture de la fiche',
    'project.maturity': 'Mise à jour de la maturité',
    'closure.report': 'Rapport d’achèvement rattaché',
};

/** Lifecycle phases in full with their key date; current in solid orange, past in green, future in grey (01 § 4.2). */
function Lifecycle({ phases, status, special }: { phases: Phase[]; status: string; special: StatusRequest | undefined }) {
    const current = phases.find((p) => p.state === 'en_cours');
    return (
        <section className="dgf-panel p-5" aria-label="Cycle de vie">
            <ol className="grid grid-cols-5 gap-1.5">
                {phases.map((p) => (
                    <li
                        key={p.key}
                        className={cn(
                            'rounded-xl px-3 py-2.5 text-center',
                            p.state === 'passee' && 'bg-dgf-green-soft text-dgf-green-ink dark:bg-[#27865B]/20',
                            p.state === 'en_cours' && 'bg-[#E98735] text-[#273142]',
                            p.state === 'a_venir' && 'text-dgf-muted bg-[#F1EFEA] dark:bg-white/10',
                        )}
                    >
                        <span className="block text-sm font-bold">{p.label}</span>
                        <span className="block text-[0.7rem]">
                            {p.date ? `${p.dateLabel} ${date(p.date)}` : p.dateLabel ? `${p.dateLabel} non saisie` : ' '}
                        </span>
                        {p.state === 'en_cours' && special && (
                            <span
                                className={cn(
                                    'mt-1 inline-block rounded-full px-2 py-0.5 text-[0.65rem] font-bold',
                                    special.kind === 'suspension' ? 'bg-dgf-danger text-white' : 'text-dgf-orange-ink bg-white',
                                )}
                            >
                                {special.kind === 'suspension' ? 'Suspendu' : 'Prorogé'} le {date(special.effective_on)}
                            </span>
                        )}
                    </li>
                ))}
            </ol>
            {status === 'cloture' ? (
                <p className="text-dgf-green-ink mt-3 text-sm font-semibold">Projet clôturé.</p>
            ) : (
                current &&
                current.missing.length > 0 && (
                    <p className="text-dgf-muted mt-3 text-sm">
                        Pour passer à la phase suivante : <b className="text-dgf-ink">{current.missing.join(' · ')}</b>
                    </p>
                )
            )}
            {special && <p className="text-dgf-muted mt-1 text-xs">Motif : {special.reason}</p>}
        </section>
    );
}

/** Validation and status: no free status change for a suspension or a prorogation, they are declared then validated (01 § 4.3). */
function StatusBlock({
    project,
    transitions,
    statuses,
    canUpdate,
    canValidate,
    canRequest,
}: {
    project: Project;
    transitions: string[];
    statuses: Record<string, string>;
    canUpdate: boolean;
    canValidate: boolean;
    canRequest: boolean;
}) {
    const [kind, setKind] = useState<string | null>(null);
    const form = useForm({ kind: '', reason: '', effective_on: new Date().toISOString().slice(0, 10), new_deadline: '', document_id: '' });
    const plain = transitions.filter((t) => !['suspendu', 'proroge'].includes(t));
    return (
        <Section title="Statut et validation">
            {project.validated_at ? (
                <p className="bg-dgf-green-soft text-dgf-green-ink rounded-xl px-3 py-2 text-sm">
                    Fiche validée. Une réouverture motivée est nécessaire pour la modifier.
                </p>
            ) : (
                <p className="text-dgf-muted text-sm">Fiche en attente de validation.</p>
            )}
            {plain.length > 0 && (canUpdate || canValidate) && (
                <form
                    className="mt-3 flex flex-wrap items-center gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        router.post(`/projets/${project.id}/statut`, { status: new FormData(event.currentTarget).get('status') });
                    }}
                >
                    <label htmlFor="status" className="text-dgf-muted text-sm">
                        Passer à
                    </label>
                    <select id="status" name="status" className="rounded-md border px-3 py-2 text-sm dark:bg-transparent">
                        {plain.map((s: string) => (
                            <option key={s} value={s}>
                                {statuses[s]}
                            </option>
                        ))}
                    </select>
                    <Button type="submit" variant="outline">
                        Changer de phase
                    </Button>
                </form>
            )}
            {canRequest && !['cloture'].includes(project.status) && (
                <div className="mt-3 flex flex-wrap gap-2">
                    {(['suspension', 'prorogation'] as const).map((k) => (
                        <Btn
                            key={k}
                            variant="secondary"
                            className="h-8 px-3 text-xs"
                            onClick={() => {
                                setKind(k);
                                form.setData('kind', k);
                            }}
                        >
                            {k === 'suspension' ? 'Déclarer une suspension' : 'Enregistrer une prorogation'}
                        </Btn>
                    ))}
                </div>
            )}
            {kind && (
                <form
                    className="border-dgf-rule mt-3 grid gap-2 border-t pt-3"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(`/projets/${project.id}/demandes-statut`, { preserveScroll: true, onSuccess: () => setKind(null) });
                    }}
                >
                    <Field label="Motif" error={form.errors.reason}>
                        {(id) => <TextInput id={id} value={form.data.reason} onChange={(e) => form.setData('reason', e.target.value)} />}
                    </Field>
                    <Field label="Date d’effet" error={form.errors.effective_on}>
                        {(id) => (
                            <TextInput
                                id={id}
                                type="date"
                                value={form.data.effective_on}
                                onChange={(e) => form.setData('effective_on', e.target.value)}
                            />
                        )}
                    </Field>
                    {kind === 'prorogation' && (
                        <Field label="Nouvelle date limite de décaissement" error={form.errors.new_deadline}>
                            {(id) => (
                                <TextInput
                                    id={id}
                                    type="date"
                                    value={form.data.new_deadline}
                                    onChange={(e) => form.setData('new_deadline', e.target.value)}
                                />
                            )}
                        </Field>
                    )}
                    <Field
                        label="Pièce justificative (lettre du bailleur)"
                        error={form.errors.document_id}
                        hint="déposée au préalable dans l’onglet Dossier"
                    >
                        {(id) => (
                            <SelectInput id={id} value={form.data.document_id} onChange={(e) => form.setData('document_id', e.target.value)}>
                                <option value="">Choisir un document</option>
                                {project.documents.map((d) => (
                                    <option key={d.id} value={d.id}>
                                        {d.title}
                                    </option>
                                ))}
                            </SelectInput>
                        )}
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Btn variant="secondary" type="button" onClick={() => setKind(null)}>
                            Annuler
                        </Btn>
                        <Btn type="submit" busy={form.processing}>
                            Envoyer pour validation
                        </Btn>
                    </div>
                </form>
            )}
            {canValidate && project.validated_at && (
                <div className="mt-3">
                    <Reopen id={project.id} />
                </div>
            )}
        </Section>
    );
}

type FinTab = 'conventions' | 'conditions' | 'mouvements' | 'contrepartie';

/** Financing tab with its four sub-tabs (01 § 5.4). */
function Financing({
    project,
    canUpdate,
    donors,
    currencies,
    counterpart,
    expenditures,
}: {
    project: Project;
    canUpdate: boolean;
    donors: Ref[];
    currencies: Currency[];
    counterpart: CounterpartMonth[];
    expenditures: ExpenditureFile[];
}) {
    const [sub, setSub] = useState<FinTab>('conventions');
    const conditions = project.agreements.flatMap((a) => a.conditions.map((c) => ({ ...c, agreement: a.reference })));
    const satisfied = conditions.filter((c) => ['satisfaite', 'levee', 'non_applicable'].includes(c.status)).length;
    return (
        <>
            <div role="tablist" aria-label="Sous-onglets du financement" className="border-dgf-line flex gap-1 overflow-x-auto border-b">
                {(
                    [
                        ['conventions', 'Conventions'],
                        ['conditions', 'Conditions et échéances'],
                        ['mouvements', 'Engagements et décaissements'],
                        ['contrepartie', 'Contrepartie'],
                    ] as [FinTab, string][]
                ).map(([k, l]) => (
                    <button
                        key={k}
                        type="button"
                        role="tab"
                        aria-selected={sub === k}
                        onClick={() => setSub(k)}
                        className={cn(
                            '-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-semibold whitespace-nowrap',
                            sub === k ? 'border-dgf-orange text-dgf-ink' : 'text-dgf-muted hover:text-dgf-ink border-transparent',
                        )}
                    >
                        {l}
                    </button>
                ))}
            </div>

            {sub === 'conventions' && (
                <Section title="Conventions de financement">
                    <ul className="divide-dgf-rule -my-1 divide-y">
                        {project.agreements.map((a) => {
                            const ceiling = Number(a.amount_original) + a.amendments.reduce((n: number, x) => n + Number(x.amount_delta), 0);
                            const out = a.disbursements
                                .filter((d) => d.kind === 'disbursement')
                                .reduce((n: number, d) => n + Number(d.amount_original), 0);
                            return (
                                <li
                                    key={a.id}
                                    className="grid gap-1 py-3 text-sm lg:grid-cols-[minmax(0,1.3fr)_10rem_minmax(0,2fr)_8rem] lg:items-center"
                                >
                                    <span className="min-w-0">
                                        <b>{clean(a.donor?.label)}</b>
                                        <span className="text-dgf-muted block text-xs">
                                            {a.reference}
                                            {a.is_counterpart
                                                ? ' · contrepartie de l’État'
                                                : a.payment_circuit
                                                  ? ` · ${circuits[a.payment_circuit]}`
                                                  : ''}
                                        </span>
                                    </span>
                                    <span className="dgf-num font-semibold">
                                        {money(a.amount_original, a.currency_code === 'XOF' ? 'FCFA' : a.currency_code)}
                                    </span>
                                    <span className="text-dgf-muted text-xs">
                                        Signature {date(a.signed_on)} · vigueur {date(a.effective_on)} ·{' '}
                                        <span className={cn(late(a.disbursement_deadline) && 'text-dgf-danger font-semibold')}>
                                            limite {date(a.disbursement_deadline)}
                                        </span>{' '}
                                        · clôture {date(a.closing_on)}
                                    </span>
                                    <span className="dgf-num text-right text-xs font-semibold">
                                        {ceiling > 0 ? `${pct((out / ceiling) * 100)} décaissés` : 'Non calculable'}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                    {canUpdate && <AgreementForm projectId={project.id} donors={donors} currencies={currencies} />}
                </Section>
            )}

            {sub === 'conditions' && (
                <Section
                    title="Conditions préalables au premier décaissement"
                    aside={
                        <Link href="/projets/preparation/mise-en-vigueur" className="dgf-link">
                            Mise en vigueur et conditions préalables
                        </Link>
                    }
                >
                    <p className="text-sm">
                        <b className="dgf-num">
                            {satisfied} / {conditions.length || 6}
                        </b>{' '}
                        conditions satisfaites
                    </p>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-white/10">
                        <span
                            className="bg-dgf-green block h-full rounded-full"
                            style={{ width: `${conditions.length ? (satisfied / conditions.length) * 100 : 0}%` }}
                        />
                    </span>
                    {conditions.length === 0 ? (
                        <p className="text-dgf-muted mt-3 text-sm">Les six conditions sont créées à la saisie de la date de signature.</p>
                    ) : (
                        <ul className="divide-dgf-rule mt-3 divide-y">
                            {conditions.map((c) => (
                                <li key={c.id} className="grid gap-1 py-2.5 text-sm md:grid-cols-[minmax(0,1fr)_12rem_12rem]">
                                    <span>
                                        {c.category && <b>{c.category}. </b>}
                                        {c.title}
                                    </span>
                                    <span className="text-dgf-muted text-xs">{c.responsible ?? 'Responsable non renseigné'}</span>
                                    <span
                                        className={cn(
                                            'text-xs',
                                            late(c.due_on) && !['satisfaite', 'levee', 'non_applicable'].includes(c.status)
                                                ? 'text-dgf-danger font-semibold'
                                                : 'text-dgf-muted',
                                        )}
                                    >
                                        {conditionStatuses[c.status] ?? c.status} ·{' '}
                                        {c.satisfied_on ? `le ${date(c.satisfied_on)}` : c.due_on ? `échéance ${date(c.due_on)}` : 'selon convention'}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>
            )}

            {sub === 'mouvements' && (
                <>
                    {project.agreements.map((a) => (
                        <Section key={a.id} title={`${a.reference} · ${clean(a.donor?.label)}`}>
                            <Movements rows={a.disbursements} />
                            {canUpdate && (
                                <div className="border-dgf-rule mt-3 grid gap-2 border-t pt-3">
                                    <DisbursementForm agreementId={a.id} />
                                    <AmendmentForm agreementId={a.id} />
                                </div>
                            )}
                        </Section>
                    ))}
                    <Section
                        title="Dossiers de dépense en cours"
                        aside={
                            <Link href="/projets/financement" className="dgf-link">
                                Circuit de la dépense
                            </Link>
                        }
                    >
                        {expenditures.length === 0 ? (
                            <Empty>Aucun dossier de dépense.</Empty>
                        ) : (
                            <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                                {expenditures.map((f) => (
                                    <li key={f.reference} className="flex flex-wrap justify-between gap-2 py-2">
                                        <span>
                                            <b>{f.reference}</b> · {f.object} · {moneyShort(f.amount)} FCFA
                                        </span>
                                        <span className={cn('text-xs font-semibold', f.pending?.late ? 'text-dgf-danger' : 'text-dgf-muted')}>
                                            {f.status === 'paye'
                                                ? `Payé le ${date(f.paidOn)}`
                                                : f.status === 'rejete'
                                                  ? 'Rejeté'
                                                  : `Étape ${f.pending?.code} · ${f.pending?.actor} · ${f.pending?.elapsed} j${f.pending?.target ? ` / ${f.pending?.target} j` : ''}`}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Section>
                </>
            )}

            {sub === 'contrepartie' && (
                <Section
                    title={`Contrepartie de l’État ${new Date().getFullYear()}`}
                    aside={
                        <Link href="/projets/financement/contrepartie" className="dgf-link">
                            Saisir la contrepartie
                        </Link>
                    }
                >
                    {counterpart.length === 0 ? (
                        <Empty>Non renseigné : aucune contrepartie saisie pour l’année.</Empty>
                    ) : (
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-dgf-line text-dgf-muted border-b text-left text-[0.68rem] uppercase">
                                    <th className="py-1.5">Mois</th>
                                    <th className="py-1.5 text-right">Besoin</th>
                                    <th className="py-1.5 text-right">Inscrit</th>
                                    <th className="py-1.5 text-right">Mobilisé</th>
                                    <th className="py-1.5 text-right">Écart</th>
                                </tr>
                            </thead>
                            <tbody className="divide-dgf-rule divide-y">
                                {counterpart.map((m) => {
                                    const gap = Number(m.need_xof) - Number(m.budgeted_xof);
                                    return (
                                        <tr key={m.month}>
                                            <td className="py-1.5">{new Date(2000, m.month - 1).toLocaleDateString('fr-FR', { month: 'long' })}</td>
                                            <td className="dgf-num py-1.5 text-right">{money(m.need_xof)}</td>
                                            <td className="dgf-num py-1.5 text-right">{money(m.budgeted_xof)}</td>
                                            <td className="dgf-num py-1.5 text-right">{money(m.mobilized_xof)}</td>
                                            <td className={cn('dgf-num py-1.5 text-right', gap > 0 && 'text-dgf-danger font-semibold')}>
                                                {gap > 0 ? `${money(gap)} (${pct((gap / Number(m.need_xof)) * 100)})` : 'Aucun'}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </Section>
            )}
        </>
    );
}

function Fact({ label, note, alert, warn, children }: { label: string; note?: ReactNode; alert?: boolean; warn?: boolean; children: ReactNode }) {
    return (
        <div className={cn('dgf-panel min-w-0 p-4', alert && 'ring-dgf-danger/40 ring-1', warn && !alert && 'ring-dgf-orange/50 ring-1')}>
            <p className="text-dgf-muted text-[0.7rem] font-semibold tracking-wide uppercase">{label}</p>
            <div className="mt-1.5">{children}</div>
            {note && (
                <p
                    className={cn(
                        'mt-1.5 text-xs break-words',
                        alert ? 'text-dgf-danger font-semibold' : warn ? 'text-dgf-orange-ink font-semibold' : 'text-dgf-muted',
                    )}
                >
                    {note}
                </p>
            )}
        </div>
    );
}

function Meter({ value, tone, small }: { value: number | null; tone: 'green' | 'orange'; small?: boolean }) {
    return (
        <div className={cn('flex items-center gap-2', small ? 'min-w-28' : '')}>
            {!small && <p className="dgf-num text-dgf-ink font-serif text-2xl font-bold">{pct(value, 1)}</p>}
            <span className={cn('block flex-1 overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-white/10', small ? 'h-1.5' : 'h-2')} aria-hidden>
                <span
                    className={cn('block h-full rounded-full', tone === 'green' ? 'bg-dgf-green' : 'bg-dgf-orange')}
                    style={{ width: `${Math.min(value ?? 0, 100)}%` }}
                />
            </span>
            {small && <span className="dgf-num w-10 text-right text-xs">{pct(value)}</span>}
        </div>
    );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="min-w-0">
            <dt className="text-dgf-muted text-xs">{label}</dt>
            <dd className="break-words">{children}</dd>
        </div>
    );
}

function Reopen({ id }: { id: number }) {
    const form = useForm({ reason: '' });
    return (
        <form
            className="flex flex-wrap gap-2"
            onSubmit={(event) => {
                event.preventDefault();
                form.post(`/projets/${id}/reouvrir`);
            }}
        >
            <Input
                value={form.data.reason}
                onChange={(event) => form.setData('reason', event.target.value)}
                placeholder="Motif de réouverture"
                required
                className="max-w-md"
                aria-label="Motif de réouverture"
            />
            <Button variant="outline">Rouvrir</Button>
        </form>
    );
}

function DisbursementForm({ agreementId }: { agreementId: number }) {
    const form = useForm({ kind: 'disbursement', method: 'paiement_direct', amount_original: '', happened_on: '' });
    return (
        <form
            className="mt-2 grid gap-2 md:grid-cols-4"
            onSubmit={(event) => {
                event.preventDefault();
                form.post(`/conventions/${agreementId}/mouvements`);
            }}
        >
            <select
                className="rounded-md border px-2 py-1 text-sm dark:bg-transparent"
                value={form.data.kind}
                onChange={(event) => form.setData('kind', event.target.value)}
                aria-label="Type de mouvement"
            >
                <option value="disbursement">Décaissement</option>
                <option value="commitment">Engagement</option>
            </select>
            <Input
                placeholder="Montant"
                value={form.data.amount_original}
                onChange={(event) => form.setData('amount_original', event.target.value)}
                aria-label="Montant"
            />
            <Input
                type="date"
                value={form.data.happened_on}
                onChange={(event) => form.setData('happened_on', event.target.value)}
                aria-label="Date"
            />
            <Button size="sm">Ajouter</Button>
            {form.errors.amount_original && <p className="text-destructive col-span-4 text-xs">{form.errors.amount_original}</p>}
        </form>
    );
}

function AmendmentForm({ agreementId }: { agreementId: number }) {
    const form = useForm({ kind: 'avenant', amount_delta: '0', reason: '', signed_on: '' });
    return (
        <form
            className="mt-3 grid gap-2 md:grid-cols-4"
            onSubmit={(event) => {
                event.preventDefault();
                form.post(`/conventions/${agreementId}/avenants`);
            }}
        >
            <select
                className="rounded-md border px-2 py-1 text-sm dark:bg-transparent"
                value={form.data.kind}
                onChange={(event) => form.setData('kind', event.target.value)}
                aria-label="Type d’avenant"
            >
                <option value="avenant">Avenant</option>
                <option value="reallocation">Réallocation</option>
                <option value="prorogation">Prorogation</option>
            </select>
            <Input
                placeholder="Delta de montant"
                value={form.data.amount_delta}
                onChange={(event) => form.setData('amount_delta', event.target.value)}
                aria-label="Delta de montant"
            />
            <Input placeholder="Motif" value={form.data.reason} onChange={(event) => form.setData('reason', event.target.value)} aria-label="Motif" />
            <Button size="sm" variant="outline">
                Enregistrer l’avenant
            </Button>
        </form>
    );
}

function AgreementForm({ projectId, donors, currencies }: { projectId: number; donors: Ref[]; currencies: Currency[] }) {
    const form = useForm({ donor_id: '', reference: '', currency_code: 'XOF', amount_original: '', financing_type: 'pret', is_counterpart: false });
    return (
        <form
            className="border-dgf-rule mt-4 grid gap-2 border-t pt-4 md:grid-cols-5"
            onSubmit={(event) => {
                event.preventDefault();
                form.post(`/projets/${projectId}/conventions`);
            }}
        >
            <select
                className="rounded-md border px-2 py-1 text-sm dark:bg-transparent"
                value={form.data.donor_id}
                onChange={(event) => form.setData('donor_id', event.target.value)}
                aria-label="Bailleur"
            >
                <option value="">Bailleur</option>
                {donors.map((donor) => (
                    <option key={donor.id} value={donor.id}>
                        {donor.label}
                    </option>
                ))}
            </select>
            <Input
                placeholder="Référence"
                value={form.data.reference}
                onChange={(event) => form.setData('reference', event.target.value)}
                aria-label="Référence"
            />
            <select
                className="rounded-md border px-2 py-1 text-sm dark:bg-transparent"
                value={form.data.currency_code}
                onChange={(event) => form.setData('currency_code', event.target.value)}
                aria-label="Devise"
            >
                {currencies.map((item) => (
                    <option key={item.code} value={item.code}>
                        {item.code}
                    </option>
                ))}
            </select>
            <Input
                placeholder="Montant"
                value={form.data.amount_original}
                onChange={(event) => form.setData('amount_original', event.target.value)}
                aria-label="Montant"
            />
            <Button size="sm">Ajouter la convention</Button>
        </form>
    );
}

function ActivityForm({ projectId }: { projectId: number }) {
    const form = useForm({ year: new Date().getFullYear(), title: '', forecast_amount: '', actual_amount: '', physical_rate: '' });
    return (
        <form
            className="border-dgf-rule mt-4 grid gap-2 border-t pt-4 md:grid-cols-5"
            onSubmit={(event) => {
                event.preventDefault();
                form.post(`/projets/${projectId}/activites`);
            }}
        >
            <Input value={form.data.year} onChange={(event) => form.setData('year', Number(event.target.value))} aria-label="Année" />
            <Input
                placeholder="Activité"
                value={form.data.title}
                onChange={(event) => form.setData('title', event.target.value)}
                aria-label="Activité"
            />
            <Input
                placeholder="Prévu"
                value={form.data.forecast_amount}
                onChange={(event) => form.setData('forecast_amount', event.target.value)}
                aria-label="Montant prévu"
            />
            <Input
                placeholder="Réalisé"
                value={form.data.actual_amount}
                onChange={(event) => form.setData('actual_amount', event.target.value)}
                aria-label="Montant réalisé"
            />
            <Button size="sm">Ajouter l’activité</Button>
        </form>
    );
}

function DocumentForm({ projectId, categories }: { projectId: number; categories: string[] }) {
    const form = useForm({ project_id: projectId, category: categories[0], title: '', files: [] as File[] });
    return (
        <form
            className="border-dgf-rule mt-4 grid max-w-xl gap-2 border-t pt-4"
            onSubmit={(event) => {
                event.preventDefault();
                form.post('/documents', { forceFormData: true });
            }}
        >
            <Input
                placeholder="Titre du document"
                value={form.data.title}
                onChange={(event) => form.setData('title', event.target.value)}
                aria-label="Titre du document"
            />
            <select
                className="rounded-md border px-2 py-1 text-sm dark:bg-transparent"
                value={form.data.category}
                onChange={(event) => form.setData('category', event.target.value)}
                aria-label="Catégorie"
            >
                {categories.map((category: string) => (
                    <option key={category} value={category}>
                        {category.replaceAll('_', ' ')}
                    </option>
                ))}
            </select>
            <input type="file" multiple onChange={(event) => form.setData('files', Array.from(event.target.files ?? []))} aria-label="Fichiers" />
            <Button size="sm">Déposer</Button>
        </form>
    );
}

function LogicalFramework({ project, canUpdate }: { project: Project; canUpdate: boolean }) {
    const logical = useForm({ name: '', target: '', actual: '' });
    return (
        <Section title="Cadre logique">
            {project.logical_indicators.length === 0 && <Empty>Aucun indicateur de cadre logique.</Empty>}
            <ul className="divide-dgf-rule -my-1 divide-y">
                {project.logical_indicators.map((item) => (
                    <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                        <span className="min-w-0 break-words">{item.name}</span>
                        <span className="dgf-num text-dgf-muted">
                            cible {money(item.target, '')} · réalisé {money(item.actual, '')}
                        </span>
                    </li>
                ))}
            </ul>
            {canUpdate && (
                <form
                    className="border-dgf-rule mt-4 flex gap-2 border-t pt-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        logical.post(`/projets/${project.id}/elements/logical`);
                    }}
                >
                    <Input
                        placeholder="Indicateur de cadre logique"
                        value={logical.data.name}
                        onChange={(event) => logical.setData('name', event.target.value)}
                        aria-label="Indicateur de cadre logique"
                    />
                    <Button size="sm" variant="outline">
                        Ajouter
                    </Button>
                </form>
            )}
        </Section>
    );
}

function RisksAndRecommendations({ project, canUpdate }: { project: Project; canUpdate: boolean }) {
    const risk = useForm({ nature: '', severity: 'moyenne', suspension_risk: false });
    const recommendation = useForm({ source: 'DSEPPP', label: '', status: 'non_demarree' });
    return (
        <>
            <Section title="Risques">
                {project.risks.length === 0 && <Empty>Aucun risque enregistré.</Empty>}
                <ul className="divide-dgf-rule -my-1 divide-y">
                    {project.risks.map((item) => (
                        <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-sm">
                            <span className="min-w-0 break-words">
                                <b>{item.nature}</b>
                                {item.suspension_risk && <span className="text-dgf-danger ml-2 text-xs font-semibold">risque de suspension</span>}
                                {item.action && <span className="text-dgf-muted block text-xs">Action : {item.action}</span>}
                            </span>
                            <span className="text-dgf-muted text-xs whitespace-nowrap">
                                <span className={cn('font-semibold', item.severity === 'haute' && 'text-dgf-danger')}>
                                    Gravité {(severities[item.severity] ?? item.severity).toLowerCase()}
                                </span>
                                {item.responsible && <> · {item.responsible}</>}
                                {item.due_on && <> · {date(item.due_on)}</>}
                            </span>
                        </li>
                    ))}
                </ul>
                {canUpdate && (
                    <form
                        className="border-dgf-rule mt-4 flex gap-2 border-t pt-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            risk.post(`/projets/${project.id}/elements/risk`);
                        }}
                    >
                        <Input
                            placeholder="Risque"
                            value={risk.data.nature}
                            onChange={(event) => risk.setData('nature', event.target.value)}
                            aria-label="Risque"
                        />
                        <Button size="sm" variant="outline">
                            Ajouter le risque
                        </Button>
                    </form>
                )}
            </Section>
            <Section title="Recommandations">
                {project.recommendations.length === 0 && <Empty>Aucune recommandation.</Empty>}
                <ul className="divide-dgf-rule -my-1 divide-y">
                    {project.recommendations.map((item) => {
                        const overdue = late(item.due_on) && item.status !== 'realisee';
                        return (
                            <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-sm">
                                <span className="min-w-0 break-words">
                                    {item.label}
                                    <span className="text-dgf-muted block text-xs">
                                        {item.source}
                                        {item.responsible && <> · {item.responsible}</>}
                                    </span>
                                </span>
                                <span className={cn('text-xs whitespace-nowrap', overdue ? 'text-dgf-danger font-semibold' : 'text-dgf-muted')}>
                                    {recommendationStatuses[item.status] ?? item.status}
                                    {item.due_on && <> · {date(item.due_on)}</>}
                                    {overdue && ' · échue'}
                                </span>
                            </li>
                        );
                    })}
                </ul>
                {canUpdate && (
                    <form
                        className="border-dgf-rule mt-4 flex gap-2 border-t pt-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            recommendation.post(`/projets/${project.id}/elements/recommendation`);
                        }}
                    >
                        <Input
                            placeholder="Recommandation"
                            value={recommendation.data.label}
                            onChange={(event) => recommendation.setData('label', event.target.value)}
                            aria-label="Recommandation"
                        />
                        <Button size="sm" variant="outline">
                            Ajouter la recommandation
                        </Button>
                    </form>
                )}
            </Section>
        </>
    );
}

function Comments({ comments, type, id }: { comments: Comment[]; type: string; id: number }) {
    const form = useForm({ commentable_type: type, commentable_id: id, body: '' });
    return (
        <Section title="Commentaires">
            {comments.length === 0 && <Empty>Aucun commentaire.</Empty>}
            <ul className="grid gap-2">
                {comments.map((comment) => (
                    <li key={comment.id} className="text-sm break-words">
                        <strong>{comment.user?.name}</strong> — {comment.body}
                    </li>
                ))}
            </ul>
            <form
                className="mt-3 flex gap-2"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post('/commentaires', { preserveScroll: true, onSuccess: () => form.reset('body') });
                }}
            >
                <Input
                    value={form.data.body}
                    onChange={(event) => form.setData('body', event.target.value)}
                    placeholder="Commentaire"
                    aria-label="Commentaire"
                />
                <Button size="sm" variant="outline">
                    Publier
                </Button>
            </form>
        </Section>
    );
}

/** Latest movements first; the full history stays one click away. */
function Movements({ rows }: { rows: Movement[] }) {
    const [all, setAll] = useState(false);
    if (rows.length === 0) return <p className="text-dgf-muted mt-4 text-sm">Aucun engagement ni décaissement.</p>;
    const sorted = [...rows].sort((a, b) => String(b.happened_on).localeCompare(String(a.happened_on)));
    const shown = all ? sorted : sorted.slice(0, 6);
    return (
        <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
                <thead>
                    <tr className="border-dgf-line text-dgf-muted border-b text-left text-[0.68rem] uppercase">
                        <th className="py-1.5 pr-3 font-semibold">Mouvement</th>
                        <th className="py-1.5 pr-3 font-semibold">Date</th>
                        <th className="py-1.5 pr-3 text-right font-semibold">Montant</th>
                        <th className="py-1.5 pr-3 text-right font-semibold">Taux</th>
                        <th className="py-1.5 text-right font-semibold">FCFA</th>
                    </tr>
                </thead>
                <tbody className="divide-dgf-rule divide-y">
                    {shown.map((row) => (
                        <tr key={row.id}>
                            <td className="py-1.5 pr-3">{movementKinds[row.kind] ?? row.kind}</td>
                            <td className="py-1.5 pr-3 whitespace-nowrap">{date(row.happened_on)}</td>
                            <td className="dgf-num py-1.5 pr-3 text-right whitespace-nowrap">{money(row.amount_original, row.currency_code)}</td>
                            <td className="dgf-num text-dgf-muted py-1.5 pr-3 text-right whitespace-nowrap">{row.rate}</td>
                            <td className="dgf-num py-1.5 text-right whitespace-nowrap">{money(row.amount_xof)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {rows.length > 6 && (
                <button type="button" onClick={() => setAll((v) => !v)} className="dgf-link mt-2 text-xs">
                    {all ? 'Afficher les 6 derniers' : `Voir les ${rows.length} mouvements`}
                </button>
            )}
        </div>
    );
}
