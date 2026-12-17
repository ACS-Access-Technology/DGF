import { confirmDialog, promptDialog } from '@/components/dgf/ask';
import { AlertCard, type AlertCardData } from '@/components/dgf/alert-card';
import { type AttentionItem, type Level, LevelBadge } from '@/components/dgf/attention';
import { AnoAnswer } from '@/components/dgf/dashboard-focus';
import { ExemptionReviews } from '@/components/dgf/exemption-reviews';
import { Btn, Field, SelectInput, Tabs, TextInput } from '@/components/dgf/form';
import { Empty, MeterBar, PageHead, Section, Tag } from '@/components/dgf/registre';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { date, dueIn, isPreSignature, money, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { type SharedData } from '@/types';
import { ArrowLeft, Briefcase, ClipboardCheck, Gavel, HandCoins, Landmark, LayoutList, ListChecks, Milestone, Target, ChevronDown } from 'lucide-react';
import { FlashSuccess, StepTracker, type StepRowData } from '@/components/dgf/steps';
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

// Owner request of 28/11/2026: the sheet follows the project's life cycle, one tab per phase.
type TabKey = 'etapes' | 'maturite' | 'negociation' | 'demarrage' | 'execution' | 'finances' | 'marches' | 'cloture';
const TAB_KEYS: TabKey[] = ['etapes', 'maturite', 'negociation', 'demarrage', 'execution', 'finances', 'marches', 'cloture'];
// the tab opened by default is the project's current phase
const PHASE_TAB: Record<string, TabKey> = { en_maturation: 'maturite', en_preparation: 'maturite', en_negociation: 'maturite', en_approbation: 'maturite', signe: 'demarrage', en_vigueur: 'demarrage', en_cloture: 'cloture', cloture: 'cloture' };
type Review = { id: number; administration: string; position: number; status: string; comment: string | null; acted_at: string | null; user: { name: string } | null };
type Exemption = { id: number; reference: string; nature: string; administration: string; amount_xof: string; status: string; submitted_on: string | null; max_days: number; reviews: Review[] };
type RecordAno = { id: number; market: string; subject: string; authority: string; requested: string; elapsed: number; target: number; answered: boolean; answeredOn: string | null; decision: string | null; canAnswer: boolean };
type Blocker = { id: number; kind: string; target: string | null; description: string; status: string; reporter: string | null; since: string; resolution: string | null; resolvedAt: string | null };
const ANO_DECISION: Record<string, string> = { favorable: 'Avis favorable', reserve: 'Avis avec réserves', defavorable: 'Avis défavorable' };
const EXEMPTION_STATUS: Record<string, string> = { constitution: 'En constitution', transmis: 'Transmis', instruction: 'En instruction', approuve: 'Approuvé', rejete: 'Rejeté' };
type Phase = {
    key: string;
    label: string;
    objective: string;
    activities: string;
    actors: string[];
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
    total_cost_xof: Num | null;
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
    maturity?: {
        negotiation?: Negotiation;
        negotiation_history?: { status?: string; by?: string; at?: string; comment?: string }[];
    } | null;
};
type Negotiation = {
    agreement_id?: number;
    rate_kind?: string;
    rate?: string;
    maturity_years?: string;
    grace_years?: string;
    fees?: string;
    currency?: string;
    hedge?: string;
    counterpart?: string;
    status?: string;
    comment?: string;
    document_id?: number;
    by?: string;
    at?: string;
};
type DrawdownRequest = {
    id: number;
    financing_agreement_id: number | null;
    amount_original: string;
    currency_code: string;
    purpose: string;
    period: string | null;
    comment: string | null;
    status: string;
    created_at: string;
    attachments: { piece: string; label: string; document_id: number }[] | null;
    requester: { id: number; name: string } | null;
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
    contractor: string | null;
    local_sme: boolean;
    no_objections: { answered_on: string | null }[];
    execution: { amount: number; consumed: number | null; physical: number | null; financial: number | null; tone: 'vert' | 'orange' | 'rouge' | null };
};
const MARKET_TONES = { rouge: ['danger', 'Marché en retard'], orange: ['warn', 'À surveiller'], vert: ['done', 'Dans les délais'] } as const;
type CounterpartMonth = { month: number; need_xof: Num; budgeted_xof: Num; mobilized_xof: Num };
type ExpenditureFile = {
    reference: string;
    object: string;
    amount: number;
    status: string;
    paidOn: string | null;
    pending: { code: string; action: string; actor: string; target: number | null; elapsed: number; late: boolean } | null;
    stages: { code: string; actor: string; action: string; documents: string | null; target: number | null; status: string; entry: string | null; exit: string | null; days: number | null }[];
};
const STAGE: Record<string, string> = { franchie: 'Franchie', differee: 'Différée', rejetee: 'Rejetée', en_cours: 'En cours', a_venir: 'À venir' };
type Ptba = { year: number; planned: number; actual: number; financialRate: number | null; physical: number | null; weighted: boolean } | null;
type Closure = { opensOn: string | null; remaining: string | null; rates: { financial: number; physical: number } };
type Currency = { id: number; code: string; label: string };
/** Maturation file (DT-29): seven points before signature, studies with their date, EIES sent / validated. */
type ReadinessPoint = { key: string; label: string; status: string; responsible: string | null; date: string | null; document_id: number | null };
type Readiness = {
    points: ReadinessPoint[];
    validated: number;
    studies: { aps: string | null; apd: string | null; dao: string | null };
    eies: { sent_on: string | null; validated_on: string | null };
};
type MaturityLimits = { studyYears: number | null; eiesDays: number };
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
    readiness: Readiness;
    readinessStatuses: Record<string, string>;
    maturityLimits: MaturityLimits;
    exemptions: Exemption[];
    fieldKeys: string[];
    canReviewExemption: boolean;
    anos: RecordAno[];
    blockers: Blocker[];
    steps: StepRowData[];
    stepActors: Record<string, string>;
    stepNotice: number;
    canRemind: boolean;
    canUpdateSteps: boolean;
    canNegotiate: boolean;
    canRequestDrawdown: boolean;
    canReviewDrawdown: boolean;
    drawdownRequests: DrawdownRequest[];
};

const clean = (s: string | null | undefined) => (s ?? 'Non renseigné').replace(/\s*[—(]\s*(démonstration|fictif)\)?\s*$/u, '');
const late = (d: string | null | undefined) => !!d && new Date(d.slice(0, 10)) < new Date(new Date().toDateString());
const monthsTo = (d: string | null) => (d ? (new Date(d).getTime() - Date.now()) / (30.44 * 86400000) : null);

const DRAWDOWN_STATUS: Record<string, string> = {
    brouillon: 'Brouillon',
    soumise: 'Soumise à la DGF',
    examen: 'En cours d’examen',
    complement: 'Informations complémentaires demandées',
    a_corriger: 'À corriger par l’UGP',
    validee: 'DRF validée par la DGF',
    rejetee: 'Rejetée',
    envoyee: 'Fonds envoyés à l’UGP',
    transmise: 'Tirage officiel transmis au bailleur',
    reponse: 'Réponse du bailleur reçue',
    decaisse: 'Décaissement confirmé',
};

function DrawdownTable({ project }: { project: Project }) {
    const rows = project.agreements
        .flatMap((a) => a.disbursements.map((d) => ({ ...d, donor: a.donor?.label, reference: a.reference })))
        .sort((x, y) => (y.happened_on ?? '').localeCompare(x.happened_on ?? ''));
    // the 5 most recent stay visible, the others unfold on demand (owner request of 02/12/2026)
    const [all, setAll] = useState(false);
    if (rows.length === 0) return <Empty>Aucun tirage enregistré.</Empty>;
    const shown = all ? rows : rows.slice(0, 5);
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
                <thead>
                    <tr className="border-dgf-line text-dgf-muted border-b text-left text-[0.68rem] uppercase">
                        <th className="py-1.5 pr-3 font-semibold">Convention</th>
                        <th className="py-1.5 pr-3 font-semibold">Bailleur</th>
                        <th className="py-1.5 pr-3 font-semibold">Nature</th>
                        <th className="py-1.5 pr-3 font-semibold">Date</th>
                        <th className="py-1.5 text-right font-semibold">Montant</th>
                    </tr>
                </thead>
                <tbody className="divide-dgf-rule divide-y">
                    {shown.map((d) => (
                        <tr key={d.id}>
                            <td className="py-1.5 pr-3">{d.reference}</td>
                            <td className="py-1.5 pr-3">{clean(d.donor)}</td>
                            <td className="py-1.5 pr-3">{movementKinds[d.kind] ?? d.kind}</td>
                            <td className="py-1.5 pr-3 whitespace-nowrap">{date(d.happened_on)}</td>
                            <td className="dgf-num py-1.5 text-right">{money(d.amount_original)} {d.currency_code}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {rows.length > 5 && (
                <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="dgf-link mt-2 inline-flex items-center gap-1 text-xs font-semibold">
                    <ChevronDown className={cn('size-3.5 transition-transform', all && 'rotate-180')} aria-hidden />
                    {all ? 'Afficher les 5 plus récents' : `Afficher les ${rows.length - 5} autres tirages`}
                </button>
            )}
        </div>
    );
}

function DrawdownRequests({ project, requests, canRequest, canReview, open, onOpen }: { project: Project; requests: DrawdownRequest[]; canRequest: boolean; canReview: boolean; open: boolean; onOpen: (open: boolean) => void }) {
    const form = useForm({ financing_agreement_id: '', amount_original: '', purpose: '', period: '', comment: '', lettre: null as File | null, plan: null as File | null, formulaires: null as File | null });
    const act = async (id: number, status: 'validee' | 'complement' | 'rejetee' | 'envoyee' | 'soumise') => {
        let comment = '';
        if (status === 'rejetee') {
            const note = await promptDialog({ title: 'Rejeter la DRF', confirmLabel: 'Rejeter', tone: 'danger', label: 'Motif du rejet', required: true });
            if (note === null) return;
            comment = note;
        } else {
            const titles = { validee: 'Valider la DRF ?', complement: 'Demander un complément ?', envoyee: 'Débloquer les fonds et les envoyer à l’UGP ?', soumise: 'Renvoyer la DRF ?' };
            const ok = await confirmDialog({ title: titles[status], message: status === 'envoyee' ? 'Le montant est enregistré sur la convention et notifié à l’UGP.' : undefined, confirmLabel: 'Confirmer', tone: status === 'envoyee' ? 'green' : 'primary' });
            if (!ok) return;
        }
        router.post(`/demandes-decaissement/${id}`, { status, comment }, { preserveScroll: true });
    };
    if (!open && requests.length === 0) return null;
    const piece = (key: 'lettre' | 'plan' | 'formulaires', label: string) => (
        <label className="grid gap-1 text-sm">
            <span className="font-semibold">{label}</span>
            <input type="file" required onChange={(e) => form.setData(key, e.target.files?.[0] ?? null)} />
        </label>
    );
    return (
        <Section title="Demandes de décaissement" aside="DRF adressée à la DGF">
            <p className="text-dgf-muted mb-3 text-xs">L’UGP dépose la DRF avec la lettre, le plan de décaissement et les formulaires du bailleur. La DGF valide la DRF, puis débloque les fonds et les envoie à l’UGP. La demande seule n’est pas un décaissement.</p>
            {canRequest && open && (
                <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); form.post(`/projets/${project.id}/demandes-decaissement`, { forceFormData: true, preserveScroll: true, onSuccess: () => { form.reset(); onOpen(false); } }); }}>
                    <label className="grid gap-1 text-sm"><span className="font-semibold">Convention</span>
                        <select className="border-dgf-line rounded-[5px] border bg-white px-2 py-1.5 dark:border-white/15 dark:bg-transparent" value={form.data.financing_agreement_id} onChange={(e) => form.setData('financing_agreement_id', e.target.value)} required>
                            <option value="">Choisir</option>
                            {project.agreements.filter((a) => !a.is_counterpart).map((a) => <option key={a.id} value={a.id}>{a.reference} · {clean(a.donor?.label)}</option>)}
                        </select>
                    </label>
                    <label className="grid gap-1 text-sm"><span className="font-semibold">Montant</span>
                        <input className="border-dgf-line rounded-[5px] border bg-white px-2 py-1.5 dark:border-white/15 dark:bg-transparent" inputMode="decimal" value={form.data.amount_original} onChange={(e) => form.setData('amount_original', e.target.value)} required />
                    </label>
                    <label className="grid gap-1 text-sm sm:col-span-2"><span className="font-semibold">Objet</span>
                        <input className="border-dgf-line rounded-[5px] border bg-white px-2 py-1.5 dark:border-white/15 dark:bg-transparent" value={form.data.purpose} onChange={(e) => form.setData('purpose', e.target.value)} required />
                    </label>
                    {piece('lettre', 'Lettre de demande')}
                    {piece('plan', 'Plan de décaissement')}
                    <div className="sm:col-span-2">{piece('formulaires', 'Formulaires du bailleur')}</div>
                    <label className="grid gap-1 text-sm sm:col-span-2"><span className="font-semibold">Commentaire</span>
                        <textarea className="border-dgf-line min-h-16 rounded-[5px] border bg-white px-2 py-1.5 dark:border-white/15 dark:bg-transparent" value={form.data.comment} onChange={(e) => form.setData('comment', e.target.value)} />
                    </label>
                    <Btn type="submit" busy={form.processing}>Déposer la DRF</Btn>
                    <Btn type="button" variant="ghost" onClick={() => onOpen(false)}>Fermer</Btn>
                    {Object.values(form.errors)[0] && <p className="text-dgf-danger text-xs sm:col-span-2">{Object.values(form.errors)[0]}</p>}
                </form>
            )}
            {requests.length === 0 ? <Empty>Aucune demande.</Empty> : (
                <ul className="divide-dgf-rule mt-3 divide-y text-sm">
                    {requests.map((r) => (
                        <li key={r.id} className="grid gap-2 py-2.5">
                            <span>
                                <b>{money(r.amount_original)} {r.currency_code}</b> · {r.purpose}
                                <span className="text-dgf-muted block text-xs">{DRAWDOWN_STATUS[r.status] ?? r.status} · {r.requester?.name ?? 'UGP'} · {date(r.created_at)}{r.period ? ` · ${r.period}` : ''}</span>
                            </span>
                            {(r.attachments ?? []).length > 0 && (
                                <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                                    {r.attachments!.map((a) => <a key={a.document_id} href={`/documents/${a.document_id}`} className="dgf-link">{a.label}</a>)}
                                </span>
                            )}
                            {canReview && ['soumise', 'examen'].includes(r.status) && (
                                <span className="flex flex-wrap gap-2">
                                    <Btn type="button" onClick={() => act(r.id, 'validee')}>Valider la DRF</Btn>
                                    <Btn type="button" variant="ghost" onClick={() => act(r.id, 'complement')}>Demander un complément</Btn>
                                    <Btn type="button" variant="danger" onClick={() => act(r.id, 'rejetee')}>Rejeter</Btn>
                                </span>
                            )}
                            {canReview && r.status === 'validee' && <Btn type="button" onClick={() => act(r.id, 'envoyee')}>Débloquer les fonds et les envoyer à l’UGP</Btn>}
                            {canRequest && ['complement', 'a_corriger'].includes(r.status) && <Btn type="button" onClick={() => act(r.id, 'soumise')}>Renvoyer la DRF</Btn>}
                        </li>
                    ))}
                </ul>
            )}
        </Section>
    );
}

function NegotiationPanel({ project, canNegotiate }: { project: Project; canNegotiate: boolean }) {
    const current = project.maturity?.negotiation;
    const form = useForm({
        agreement_id: current?.agreement_id ? String(current.agreement_id) : '',
        rate_kind: current?.rate_kind ?? '',
        rate: current?.rate ?? '',
        maturity_years: current?.maturity_years ?? '',
        grace_years: current?.grace_years ?? '',
        fees: current?.fees ?? '',
        currency: current?.currency ?? '',
        hedge: current?.hedge ?? '',
        counterpart: current?.counterpart ?? '',
        status: current?.status ?? 'en_cours',
        comment: current?.comment ?? '',
        file: null as File | null,
    });
    return (
        <Section title="Négociation des conditions de financement">
            <p className="text-dgf-muted mb-4 text-sm">La DGF négocie directement avec les bailleurs pour optimiser le coût du crédit : taux, maturité et différé, commissions, devise et risques, part de contrepartie nationale.</p>
            <dl className="mb-4 grid gap-3 text-sm sm:grid-cols-2">
                <Item label="Taux">{current?.rate ? `${current.rate_kind === 'variable' ? 'Variable' : 'Fixe'} · ${current.rate}` : 'Non renseigné'}</Item>
                <Item label="Maturité et différé">{[current?.maturity_years, current?.grace_years].filter(Boolean).join(' · ') || 'Non renseigné'}</Item>
                <Item label="Commissions et frais">{current?.fees || 'Non renseigné'}</Item>
                <Item label="Devise et risques">{[current?.currency, current?.hedge].filter(Boolean).join(' · ') || 'Non renseigné'}</Item>
                <Item label="Contrepartie nationale">{current?.counterpart || 'Non renseigné'}</Item>
                <Item label="Statut">{current?.status === 'convenue' ? 'Convenue' : current?.status === 'reportee' ? 'Reportée' : current ? 'En cours' : 'Non renseigné'}</Item>
            </dl>
            {(project.maturity?.negotiation_history ?? []).length > 0 && (
                <ul className="text-dgf-muted mb-4 text-xs">
                    {project.maturity?.negotiation_history?.map((h, i) => <li key={i}>{date(h.at)} · {h.by} · {h.status}{h.comment ? ` · ${h.comment}` : ''}</li>)}
                </ul>
            )}
            {canNegotiate && (
                <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); form.post(`/projets/${project.id}/negociation`, { forceFormData: true, preserveScroll: true }); }}>
                    <label className="grid gap-1 text-sm"><span className="font-semibold">Convention</span>
                        <select className="border-dgf-line rounded-[5px] border px-2 py-1.5" value={form.data.agreement_id} onChange={(e) => form.setData('agreement_id', e.target.value)} required>
                            <option value="">Choisir</option>
                            {project.agreements.map((a) => <option key={a.id} value={a.id}>{a.reference} · {clean(a.donor?.label)}</option>)}
                        </select>
                    </label>
                    <label className="grid gap-1 text-sm"><span className="font-semibold">Taux</span>
                        <span className="flex gap-2">
                            <select className="border-dgf-line rounded-[5px] border px-2 py-1.5" value={form.data.rate_kind} onChange={(e) => form.setData('rate_kind', e.target.value)}>
                                <option value="">—</option><option value="fixe">Fixe</option><option value="variable">Variable</option>
                            </select>
                            <input className="border-dgf-line min-w-0 flex-1 rounded-[5px] border px-2 py-1.5" placeholder="Valeur négociée" value={form.data.rate} onChange={(e) => form.setData('rate', e.target.value)} />
                        </span>
                    </label>
                    <label className="grid gap-1 text-sm"><span className="font-semibold">Maturité</span><input className="border-dgf-line rounded-[5px] border px-2 py-1.5" value={form.data.maturity_years} onChange={(e) => form.setData('maturity_years', e.target.value)} /></label>
                    <label className="grid gap-1 text-sm"><span className="font-semibold">Différé</span><input className="border-dgf-line rounded-[5px] border px-2 py-1.5" value={form.data.grace_years} onChange={(e) => form.setData('grace_years', e.target.value)} /></label>
                    <label className="grid gap-1 text-sm sm:col-span-2"><span className="font-semibold">Commissions et frais annexes</span><textarea className="border-dgf-line min-h-16 rounded-[5px] border px-2 py-1.5" value={form.data.fees} onChange={(e) => form.setData('fees', e.target.value)} /></label>
                    <label className="grid gap-1 text-sm"><span className="font-semibold">Devise</span><input className="border-dgf-line rounded-[5px] border px-2 py-1.5" value={form.data.currency} onChange={(e) => form.setData('currency', e.target.value)} /></label>
                    <label className="grid gap-1 text-sm"><span className="font-semibold">Couverture des risques</span><input className="border-dgf-line rounded-[5px] border px-2 py-1.5" value={form.data.hedge} onChange={(e) => form.setData('hedge', e.target.value)} /></label>
                    <label className="grid gap-1 text-sm sm:col-span-2"><span className="font-semibold">Part de contrepartie nationale</span><textarea className="border-dgf-line min-h-16 rounded-[5px] border px-2 py-1.5" value={form.data.counterpart} onChange={(e) => form.setData('counterpart', e.target.value)} /></label>
                    <label className="grid gap-1 text-sm"><span className="font-semibold">Statut</span>
                        <select className="border-dgf-line rounded-[5px] border px-2 py-1.5" value={form.data.status} onChange={(e) => form.setData('status', e.target.value)}>
                            <option value="en_cours">En cours</option><option value="convenue">Convenue</option><option value="reportee">Reportée</option>
                        </select>
                    </label>
                    <label className="inline-flex h-10 cursor-pointer items-center justify-center self-end rounded-[5px] bg-[#E98735] px-3 text-xs font-bold text-[#273142]">
                        {form.data.file ? form.data.file.name : 'Importer'}
                        <input type="file" className="sr-only" onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)} />
                    </label>
                    <label className="grid gap-1 text-sm sm:col-span-2"><span className="font-semibold">Commentaire</span><textarea className="border-dgf-line min-h-16 rounded-[5px] border px-2 py-1.5" value={form.data.comment} onChange={(e) => form.setData('comment', e.target.value)} /></label>
                    <Btn type="submit" busy={form.processing}>Enregistrer la négociation</Btn>
                    {Object.values(form.errors)[0] && <p className="text-dgf-danger text-xs">{Object.values(form.errors)[0]}</p>}
                </form>
            )}
        </Section>
    );
}

export default function ProjectShow(props: Props) {
    // the portfolio link only for profiles whose menu opens the portfolio (a UGP's « Mon projet » opens this sheet)
    const { navigation = [] } = usePage<SharedData>().props;
    const portfolio = navigation.some((g) => g.items.some((i) => i.key === 'projets' && i.url === '/projets'));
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
        readiness,
        readinessStatuses,
        maturityLimits,
        exemptions,
        fieldKeys,
        canReviewExemption,
        anos,
        blockers,
        steps,
        stepActors,
        canRemind,
        canUpdateSteps,
        canNegotiate,
        canRequestDrawdown,
        canReviewDrawdown,
        drawdownRequests,
    } = props;
    const lateSteps = steps.filter((st) => st.state === 'retard').length;
    // not signed yet: the sheet shows the maturation file instead of execution figures (DT-29)
    const maturation = isPreSignature(project.status);
    const s = summary;
    const initial = (typeof window !== 'undefined' ? window.location.hash.slice(1) : '') as TabKey;
    const [tab, setTabState] = useState<TabKey>(TAB_KEYS.includes(initial) ? initial : (PHASE_TAB[project.status] ?? 'execution'));
    const [askDrawdown, setAskDrawdown] = useState(false);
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
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
                <PageHead
                    icon={Briefcase}
                    eyebrow={`${project.code} · ${statuses[project.status] ?? project.status}`}
                    title={clean(project.title)}
                    meta={
                        <>
                            {clean(project.ministry?.label)}
                            {s.programme && <> · {clean(s.programme)}</>}
                            {s.responsible && <> · Chargé de suivi : {s.responsible}</>}
                        </>
                    }
                    actions={
                        <>
                            {portfolio && (
                                <Link
                                    href="/projets"
                                    className="text-dgf-ink inline-flex h-10 items-center gap-2 rounded-full bg-white/85 px-4 text-sm font-semibold shadow-sm hover:bg-white"
                                >
                                    <ArrowLeft className="size-4" /> Projets
                                </Link>
                            )}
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
                                onClick={async () =>
                                    (await confirmDialog({
                                        title: 'Valider la fiche projet ?',
                                        message: 'Elle ne pourra plus être modifiée sans réouverture motivée.',
                                        confirmLabel: 'Valider la fiche',
                                        tone: 'green',
                                    })) && router.post(`/projets/${project.id}/valider`)
                                }
                            >
                                Valider la fiche
                            </Button>
                        )}
                    </div>
                )}

                {maturation && (
                    <MaturationFacts
                        readiness={readiness}
                        limits={maturityLimits}
                        cost={project.total_cost_xof}
                        donor={project.agreements.find((a) => !a.is_counterpart)?.donor?.label ?? null}
                    />
                )}
                <section className={cn('grid gap-4 md:grid-cols-2 xl:grid-cols-4', maturation && 'hidden')} aria-label="Situation du projet">
                    <Fact
                        label="Exécution physique"
                        note={
                            ptba
                                ? `PTBA ${ptba.year}, ${ptba.weighted ? 'pondéré par les montants (méthode en attente de validation DSEPPP)' : 'moyenne simple, en attente de validation DSEPPP'}`
                                : `Non renseigné : PTBA ${new Date().getFullYear()} non saisi`
                        }
                    >
                        <p className="dgf-num text-dgf-ink text-2xl font-extrabold tracking-[-0.02em]">{ptba ? pct(ptba.physical, 1) : 'Non renseigné'}</p>
                        <MeterBar value={ptba?.physical ?? null} label="Exécution physique" />
                    </Fact>
                    <Fact
                        label={`Exécution financière au ${new Date().toLocaleDateString('fr-FR')}`}
                        note={`${moneyShort(s.disbursed)} décaissés sur ${moneyShort(s.envelope)} FCFA`}
                    >
                        <p className="dgf-num text-dgf-ink text-2xl font-extrabold tracking-[-0.02em]">{s.rate === null ? 'Non calculable' : pct(s.rate)}</p>
                        <MeterBar
                            value={s.rate === null ? null : Number(s.rate)}
                            extra={Number(s.envelope) > 0 ? (Number(s.committed) / Number(s.envelope)) * 100 : null}
                            label="Exécution financière"
                        />
                    </Fact>
                    <Fact label="Date limite de décaissement" note={s.deadline ? dueIn(s.deadline) : 'Non renseignée : saisir la convention'}>
                        <p className={cn('dgf-num text-2xl font-extrabold tracking-[-0.02em]', deadlineTone || 'text-dgf-ink')}>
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

                <Lifecycle phases={phases} status={project.status} special={special} readinessDone={readiness.validated} />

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
                        { key: 'etapes', label: 'Suivi des étapes', icon: Milestone, count: lateSteps || undefined },
                        { key: 'maturite', label: 'Maturité', icon: LayoutList },
                        { key: 'negociation', label: 'Évaluation et négociation', icon: HandCoins },
                        { key: 'demarrage', label: 'Mise en vigueur', icon: ListChecks },
                        { key: 'execution', label: 'Exécution et PTBA', icon: Target },
                        { key: 'finances', label: 'Finances et exonérations', icon: Landmark, count: project.agreements.length },
                        { key: 'marches', label: 'Marchés et ANO', icon: Gavel, count: markets.length },
                        { key: 'cloture', label: 'Clôture et documents', icon: ClipboardCheck, count: project.documents.length },
                    ]}
                />

                <div role="tabpanel" className="grid gap-5">
                    {tab === 'etapes' && (
                        <>
                            <FlashSuccess />
                            <StepTracker
                                steps={steps}
                                phases={phases}
                                current={Math.min(phases.findIndex((p) => p.state === 'en_cours'), 6)}
                                options={{ actors: stepActors, statuses: { a_faire: 'À faire', en_cours: 'En cours', fait: 'Réalisée', non_applicable: 'Non applicable' }, canUpdate: canUpdateSteps, canRemind }}
                            />
                        </>
                    )}
                    {tab === 'maturite' && (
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
                                    <Item label="Chargé de suivi DSEPPP">{s.responsible ?? 'Non renseigné'}</Item>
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
                            <ReadinessChecklist
                                projectId={project.id}
                                readiness={readiness}
                                statuses={readinessStatuses}
                                limits={maturityLimits}
                                documents={project.documents}
                                canUpdate={canUpdate && maturation}
                                fieldKeys={fieldKeys}
                            />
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

                    {tab === 'negociation' && <NegotiationPanel project={project} canNegotiate={canNegotiate} />}

                    {tab === 'demarrage' && (
                        <Financing
                            subs={['conditions']}
                            project={project}
                            canUpdate={canUpdate}
                            donors={donors}
                            currencies={currencies}
                            counterpart={counterpart}
                            expenditures={expenditures}
                        />
                    )}

                    {tab === 'finances' && (
                        <>
                        <Financing
                            subs={['conventions', 'mouvements', 'contrepartie']}
                            project={project}
                            canUpdate={canUpdate}
                            donors={donors}
                            currencies={currencies}
                            counterpart={counterpart}
                            expenditures={expenditures}
                            ask={canRequestDrawdown ? (
                                <Btn type="button" onClick={() => setAskDrawdown((v) => !v)}>Demande de décaissement adressée à la DGF</Btn>
                            ) : undefined}
                        >
                            <DrawdownRequests
                                project={project}
                                requests={drawdownRequests}
                                canRequest={canRequestDrawdown}
                                canReview={canReviewDrawdown}
                                open={askDrawdown}
                                onOpen={setAskDrawdown}
                            />
                        </Financing>
                        <Section
                            title="Dossiers d’exonération"
                            aside={
                                <Link href="/exonerations" className="dgf-link">
                                    Tous les dossiers
                                </Link>
                            }
                        >
                            {exemptions.length === 0 ? (
                                <Empty>Aucun dossier d’exonération.</Empty>
                            ) : (
                                <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                                    {exemptions.map((e) => (
                                        <li key={e.id} className="grid gap-1 py-2.5 md:grid-cols-[minmax(0,1fr)_10rem_12rem] md:items-center">
                                            <span className="min-w-0">
                                                <b>{e.reference}</b> · exonération {e.nature === 'douaniere' ? 'douanière' : 'fiscale'} · {e.administration}
                                                <span className="text-dgf-muted block text-xs">
                                                    {e.submitted_on ? `Transmis le ${date(e.submitted_on)}` : 'Non transmis'} · délai cible {e.max_days} jours
                                                </span>
                                            </span>
                                            <span className="dgf-num font-semibold">{moneyShort(e.amount_xof)} FCFA</span>
                                            {e.reviews.length > 0 && (
                                                <span className="md:col-span-3">
                                                    <ExemptionReviews id={e.id} reference={e.reference} reviews={e.reviews} canReview={canReviewExemption && e.status === 'instruction'} />
                                                </span>
                                            )}
                                            <span className="text-xs">
                                                <Tag tone={e.status === 'approuve' ? 'done' : e.status === 'rejete' ? 'danger' : 'progress'}>
                                                    {EXEMPTION_STATUS[e.status] ?? e.status}
                                                </Tag>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Section>
                        </>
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
                            <Section title="Tirages">
                                <p className="text-dgf-muted mb-3 text-xs">Les tirages ci-dessous sont les mouvements déjà enregistrés. Une DRF n’y figure qu’une fois les fonds envoyés par la DGF.</p>
                                <DrawdownTable project={project} />
                            </Section>
                            <RisksAndRecommendations project={project} canUpdate={canUpdate} />
                        </>
                    )}

                    {tab === 'marches' && (
                        <>
                            <Section title="Demandes d’ANO" aside="délai cible : 21 jours">
                                {anos.length === 0 ? (
                                    <Empty>Aucune demande d’ANO.</Empty>
                                ) : (
                                    <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                                        {anos.map((a) => {
                                            const lateAno = !a.answered && a.elapsed > a.target;
                                            return (
                                                <li key={a.id} className="grid gap-2 py-2.5 lg:grid-cols-[minmax(0,1fr)_13rem_auto] lg:items-center">
                                                    <span className="min-w-0">
                                                        <b>{a.market}</b> · {a.subject}
                                                        <span className="text-dgf-muted block text-xs">
                                                            {a.authority === 'PTF' ? 'Bailleur' : 'DGMP'} · demandé le {date(a.requested)}
                                                            {a.answeredOn && ` · répondu le ${date(a.answeredOn)}`}
                                                        </span>
                                                    </span>
                                                    <span className="flex items-center gap-2">
                                                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EFEEEA] dark:bg-white/10">
                                                            <span
                                                                className={cn('block h-full rounded-full', a.answered ? 'bg-[#27865B]' : lateAno ? 'bg-[#B42318]' : 'bg-[#E98735]')}
                                                                style={{ width: `${Math.min(a.elapsed / a.target, 1) * 100}%` }}
                                                            />
                                                        </span>
                                                        <span className={cn('dgf-num text-xs font-semibold', lateAno ? 'text-dgf-danger' : 'text-dgf-muted')}>
                                                            {a.elapsed} j / {a.target} j
                                                        </span>
                                                    </span>
                                                    {a.answered ? (
                                                        <Tag tone="done">{ANO_DECISION[a.decision ?? ''] ?? 'Répondu'}</Tag>
                                                    ) : a.canAnswer ? (
                                                        <AnoAnswer id={a.id} />
                                                    ) : (
                                                        <Tag tone={lateAno ? 'danger' : 'warn'}>{lateAno ? 'En retard' : 'En attente'}</Tag>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </Section>
                            <BlockerList blockers={blockers} />
                            <Section
                                title="Marchés du projet"
                                aside={
                                    <Link href="/projets/marches/execution" className="dgf-link">
                                        Suivi de l’exécution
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
                                                <li key={m.id} className="grid gap-1 py-2.5 md:grid-cols-[minmax(0,1fr)_16rem_14rem]">
                                                    <span className="min-w-0">
                                                        <b>{m.reference}</b> · {m.title}
                                                        <span className="text-dgf-muted block text-xs">
                                                            {m.contractor ?? 'Entreprise non désignée'}
                                                            {m.local_sme && ' · PME locale'} · <span title={money(m.execution.amount)}>{moneyShort(m.execution.amount)} FCFA</span>
                                                        </span>
                                                    </span>
                                                    <span className="text-dgf-muted text-xs">
                                                        {m.stage === 'execution' || m.execution.consumed !== null ? (
                                                            <>
                                                                Physique <b className="text-dgf-ink">{pct(m.execution.physical)}</b> · financier{' '}
                                                                <b className="text-dgf-ink">{pct(m.execution.financial)}</b> · délai écoulé{' '}
                                                                <b className="text-dgf-ink">{pct(m.execution.consumed)}</b>
                                                            </>
                                                        ) : (
                                                            (stages[m.stage] ?? m.stage)
                                                        )}
                                                    </span>
                                                    <span className="flex flex-wrap items-start gap-1.5 text-xs">
                                                        {m.execution.tone && <Tag tone={MARKET_TONES[m.execution.tone][0]}>{MARKET_TONES[m.execution.tone][1]}</Tag>}
                                                        {pending.length > 0 && <span className="text-dgf-orange-ink font-semibold">{pending.length} ANO en attente</span>}
                                                    </span>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </Section>
                        </>
                    )}

                    {tab === 'cloture' && (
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
                                {maturation && (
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

const STUDIES = [
    ['aps', 'APS'],
    ['apd', 'APD'],
    ['dao', 'DAO'],
] as const;
const olderThan = (d: string, years: number) => {
    const limit = new Date(d);
    limit.setFullYear(limit.getFullYear() + years);
    return limit < new Date();
};
const daysSince = (d: string) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
const READINESS_TONE: Record<string, string> = {
    valide: 'bg-dgf-green-soft text-dgf-green-ink dark:bg-[#27865B]/20',
    en_cours: 'bg-dgf-orange-soft text-dgf-orange-ink dark:bg-[#E98735]/20',
    a_faire: 'bg-[#F1EFEA] text-dgf-muted dark:bg-white/10',
};

/** The four cards of a project in maturation: progress, studies, EIES, planned cost and target donor (DT-29). */
function MaturationFacts({
    readiness,
    limits,
    cost,
    donor,
}: {
    readiness: Readiness;
    limits: MaturityLimits;
    cost: Num | null;
    donor: string | null;
}) {
    const oldStudy =
        limits.studyYears !== null && STUDIES.some(([k]) => readiness.studies[k] && olderThan(readiness.studies[k]!, limits.studyYears!));
    const { sent_on: sent, validated_on: validated } = readiness.eies;
    const waiting = sent && !validated ? daysSince(sent) : null;
    return (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" aria-label="Maturité du projet">
            <Fact label="Avancement de la maturation" note="points validés avant la signature">
                <p className="dgf-num text-dgf-ink font-serif text-2xl font-bold">{readiness.validated} / 7</p>
                <span className="mt-2 block h-2 overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-white/10" aria-hidden>
                    <span className="bg-dgf-green block h-full rounded-full" style={{ width: `${(readiness.validated / 7) * 100}%` }} />
                </span>
            </Fact>
            <Fact
                label="Études"
                alert={oldStudy}
                note={oldStudy ? `Une étude a plus de ${limits.studyYears} ans : à actualiser` : 'date de chaque étude'}
            >
                <ul className="grid gap-0.5 text-sm">
                    {STUDIES.map(([k, label]) => {
                        const d = readiness.studies[k];
                        const old = !!d && limits.studyYears !== null && olderThan(d, limits.studyYears);
                        return (
                            <li key={k} className="flex justify-between gap-2">
                                <span className="font-semibold">{label}</span>
                                <span className={cn(old ? 'text-dgf-danger font-semibold' : d ? 'text-dgf-ink' : 'text-dgf-muted')}>
                                    {d ? date(d) : 'Non réalisée'}
                                </span>
                            </li>
                        );
                    })}
                </ul>
            </Fact>
            <Fact
                label="Étude d’impact (EIES)"
                alert={waiting !== null && waiting > limits.eiesDays}
                note={
                    waiting !== null
                        ? `en attente depuis ${waiting} j (alerte au-delà de ${limits.eiesDays} j)`
                        : sent
                          ? `envoyée le ${date(sent)}`
                          : 'à envoyer pour validation'
                }
            >
                <p className={cn('text-lg font-bold', validated ? 'text-dgf-green-ink' : sent ? 'text-dgf-orange-ink' : 'text-dgf-muted')}>
                    {validated ? `Validée le ${date(validated)}` : sent ? `Envoyée le ${date(sent)}` : 'Non envoyée'}
                </p>
            </Fact>
            <Fact label="Coût prévu et bailleur visé" note={donor ? clean(donor) : 'Bailleur non renseigné'}>
                <p className="dgf-num text-dgf-ink font-serif text-2xl font-bold">{cost ? `${moneyShort(cost)} FCFA` : 'Non renseigné'}</p>
            </Fact>
        </section>
    );
}

/** The seven points to validate before signature: owner, date, status and document of each (DT-29). */
function ReadinessChecklist({
    projectId,
    readiness,
    statuses,
    limits,
    documents,
    canUpdate,
    fieldKeys,
}: {
    projectId: number;
    readiness: Readiness;
    statuses: Record<string, string>;
    limits: MaturityLimits;
    documents: Doc[];
    canUpdate: boolean;
    fieldKeys: string[];
}) {
    const editable = (key: string) => canUpdate || fieldKeys.includes(key);
    return (
        <Section title="Avant la signature : 7 points à valider" aside={`${readiness.validated} / 7 validés`}>
            <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-sm">
                    <thead>
                        <tr className="border-dgf-line text-dgf-muted border-b text-left text-[0.68rem] uppercase">
                            <th className="py-1.5 pr-3 font-semibold">Point</th>
                            <th className="py-1.5 pr-3 font-semibold">Responsable</th>
                            <th className="py-1.5 pr-3 font-semibold">Date</th>
                            <th className="py-1.5 pr-3 font-semibold">Statut</th>
                            <th className="py-1.5 pr-3 font-semibold">Document</th>
                            {(canUpdate || fieldKeys.length > 0) && <th className="py-1.5" />}
                        </tr>
                    </thead>
                    <tbody className="divide-dgf-rule divide-y">
                        {readiness.points.map((p) => (
                            <ReadinessRow
                                key={p.key}
                                projectId={projectId}
                                point={p}
                                statuses={statuses}
                                documents={documents}
                                canUpdate={editable(p.key)}
                            />
                        ))}
                    </tbody>
                </table>
            </div>
            {canUpdate && <StudiesForm projectId={projectId} readiness={readiness} limits={limits} />}
        </Section>
    );
}

function ReadinessRow({
    projectId,
    point,
    statuses,
    documents,
    canUpdate,
}: {
    projectId: number;
    point: ReadinessPoint;
    statuses: Record<string, string>;
    documents: Doc[];
    canUpdate: boolean;
}) {
    const form = useForm({
        key: point.key,
        status: point.status,
        responsible: point.responsible ?? '',
        date: point.date ?? '',
        document_id: point.document_id ? String(point.document_id) : '',
        file: null as File | null,
    });
    const doc = documents.find((d) => d.id === point.document_id);
    if (!canUpdate) {
        return (
            <tr>
                <td className="py-2 pr-3 font-medium">{point.label}</td>
                <td className="text-dgf-muted py-2 pr-3">{point.responsible ?? 'Non renseigné'}</td>
                <td className="py-2 pr-3 whitespace-nowrap">{date(point.date)}</td>
                <td className="py-2 pr-3">
                    <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', READINESS_TONE[point.status])}>
                        {statuses[point.status]}
                    </span>
                </td>
                <td className="py-2 pr-3">
                    {doc ? (
                        <Link href={`/documents/${doc.id}`} className="dgf-link">
                            {doc.title}
                        </Link>
                    ) : (
                        <span className="text-dgf-muted">Aucun</span>
                    )}
                </td>
            </tr>
        );
    }
    const field = 'border-dgf-line w-full rounded-md border bg-white px-2 py-1 text-sm dark:bg-transparent';
    return (
        <tr>
            <td className="py-2 pr-3 font-medium">{point.label}</td>
            <td className="py-2 pr-3">
                <input
                    className={field}
                    aria-label={`Responsable : ${point.label}`}
                    placeholder="Fonction – structure (nom)"
                    value={form.data.responsible}
                    onChange={(e) => form.setData('responsible', e.target.value)}
                />
            </td>
            <td className="py-2 pr-3">
                <input
                    type="date"
                    className={field}
                    aria-label={`Date : ${point.label}`}
                    value={form.data.date}
                    onChange={(e) => form.setData('date', e.target.value)}
                />
            </td>
            <td className="py-2 pr-3">
                {/* computed from the date and the supporting document (owner request of 02/12/2026), never chosen */}
                <span className={cn('inline-block rounded-full px-2.5 py-1 text-xs font-semibold', READINESS_TONE[point.status])}>{statuses[point.status] ?? point.status}</span>
            </td>
            <td className="py-2 pr-3">
                <div className="flex flex-col items-start gap-1">
                    {doc && !form.data.file && (
                        <Link href={`/documents/${doc.id}`} className="dgf-link text-xs">{doc.title}</Link>
                    )}
                    {form.data.file && <span className="text-dgf-ink text-xs font-medium">{form.data.file.name}</span>}
                    <label className="inline-flex h-8 cursor-pointer items-center rounded-[5px] bg-[#E98735] px-3 text-xs font-bold text-[#273142] hover:bg-[#d6782c]">
                        Importer
                        <input
                            type="file"
                            className="sr-only"
                            aria-label={`Importer : ${point.label}`}
                            onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)}
                        />
                    </label>
                </div>
            </td>
            <td className="py-2 text-right">
                <Btn
                    variant="secondary"
                    className="h-8 px-3 text-xs"
                    busy={form.processing}
                    disabled={!form.isDirty}
                    onClick={() => form.post(`/projets/${projectId}/maturite`, { preserveScroll: true, forceFormData: true })}
                >
                    Enregistrer
                </Btn>
                {Object.values(form.errors)[0] && <p className="text-dgf-danger mt-1 text-xs">{Object.values(form.errors)[0]}</p>}
            </td>
        </tr>
    );
}

/** Dates of the studies and of the EIES: they feed the cards and alerts A14 (study over [P] 3 years) and A19 (EIES waiting over [P] 90 days). */
function StudiesForm({ projectId, readiness, limits }: { projectId: number; readiness: Readiness; limits: MaturityLimits }) {
    const form = useForm({
        aps: readiness.studies.aps ?? '',
        apd: readiness.studies.apd ?? '',
        dao: readiness.studies.dao ?? '',
        eies_sent_on: readiness.eies.sent_on ?? '',
        eies_validated_on: readiness.eies.validated_on ?? '',
    });
    const fields = [
        ['aps', 'Étude APS'],
        ['apd', 'Étude APD'],
        ['dao', 'DAO'],
        ['eies_sent_on', 'EIES envoyée le'],
        ['eies_validated_on', 'EIES validée par l’ANDE le'],
    ] as const;
    return (
        <form
            className="border-dgf-rule mt-4 grid gap-3 border-t pt-4 md:grid-cols-[repeat(5,minmax(0,1fr))_auto] md:items-end"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(`/projets/${projectId}/maturite/etudes`, { preserveScroll: true });
            }}
        >
            {fields.map(([k, label]) => (
                <Field key={k} label={label} error={form.errors[k]}>
                    {(id) => <TextInput id={id} type="date" value={form.data[k]} onChange={(e) => form.setData(k, e.target.value)} />}
                </Field>
            ))}
            <Btn type="submit" busy={form.processing} disabled={!form.isDirty}>
                Enregistrer les dates
            </Btn>
            <p className="text-dgf-muted text-xs md:col-span-6">
                Alerte si une étude a plus de {limits.studyYears ?? '—'} ans ou si l’EIES attend sa validation depuis plus de {limits.eiesDays} jours.
            </p>
        </form>
    );
}

const HISTORY: Record<string, string> = {
    'project.create': 'Création de la fiche',
    'project.update': 'Modification de la fiche',
    'project.status': 'Changement de statut',
    'project.validate': 'Validation de la fiche',
    'project.reopen': 'Réouverture de la fiche',
    'project.maturity': 'Mise à jour de la maturité',
    'project.studies': 'Dates des études et de l’EIES',
    'closure.report': 'Rapport d’achèvement rattaché',
};

/** Lifecycle phases in full with their key date; current in solid orange, past in green, future in grey (01 § 4.2). */
function Lifecycle({
    phases,
    status,
    special,
    readinessDone,
}: {
    phases: Phase[];
    status: string;
    special: StatusRequest | undefined;
    readinessDone: number;
}) {
    const current = phases.find((p) => p.state === 'en_cours');
    return (
        <section className="dgf-panel p-5" aria-label="Cycle de vie">
            <ol className="grid grid-cols-7 gap-1.5">
                {phases.map((p, i) => (
                    <li
                        key={p.key}
                        title={`${p.objective}. ${p.activities}.`}
                        className={cn(
                            'rounded-xl px-3 py-2.5 text-center',
                            p.state === 'passee' && 'bg-dgf-green-soft text-dgf-green-ink dark:bg-[#27865B]/20',
                            p.state === 'en_cours' && 'bg-[#E98735] text-[#273142]',
                            p.state === 'a_venir' && 'text-dgf-muted bg-[#F1EFEA] dark:bg-white/10',
                        )}
                    >
                        <span className="block text-sm font-bold">
                            {i + 1}. {p.label}
                        </span>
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
            {current && (
                <dl className="mt-3 grid gap-1 text-sm">
                    <div>
                        <dt className="text-dgf-muted inline">Objectif : </dt>
                        <dd className="text-dgf-ink inline font-semibold">{current.objective}</dd>
                    </div>
                    <div>
                        <dt className="text-dgf-muted inline">Activités : </dt>
                        <dd className="text-dgf-ink inline">{current.activities}</dd>
                    </div>
                    {current.actors.length > 0 && (
                        <div>
                            <dt className="text-dgf-muted inline">Acteurs : </dt>
                            <dd className="text-dgf-ink inline">{current.actors.join(' · ')}</dd>
                        </div>
                    )}
                </dl>
            )}
            {isPreSignature(status) && (
                <p className="text-dgf-muted mt-3 text-sm">
                    Pour passer à Signé, les 7 points doivent être validés <b className="text-dgf-ink">({readinessDone} / 7)</b>.
                </p>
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
            {/* Q38: the status is computed from the recorded activities, never chosen by hand */}
            <p className="text-dgf-muted mt-3 text-sm">
                Statut actuel : <b className="text-dgf-ink">{statuses[project.status] ?? project.status}</b>
                {plain.length > 0 && <> · passe à « {statuses[plain[0]]} » dès que les activités de l’étape en cours sont réalisées</>}.
            </p>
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
    subs,
    project,
    canUpdate,
    donors,
    currencies,
    counterpart,
    expenditures,
    ask,
    children,
}: {
    subs: FinTab[];
    project: Project;
    canUpdate: boolean;
    donors: Ref[];
    currencies: Currency[];
    counterpart: CounterpartMonth[];
    expenditures: ExpenditureFile[];
    ask?: ReactNode;
    children?: ReactNode;
}) {
    const [sub, setSub] = useState<FinTab>(subs[0]);
    // A cofinancing agreement copies the same six conditions. One row per category and title, from the main agreement.
    const met = (s: string) => ['satisfaite', 'levee', 'non_applicable'].includes(s);
    const byKey = new Map<string, (typeof project.agreements)[number]['conditions'][number] & { agreement: string }>();
    for (const a of [...project.agreements].sort(
        (a, b) => Number(a.is_counterpart) - Number(b.is_counterpart) || String(a.signed_on ?? '').localeCompare(String(b.signed_on ?? '')),
    )) {
        for (const c of a.conditions) {
            const key = `${c.category ?? ''}|${c.title}`;
            const prev = byKey.get(key);
            if (!prev || (met(c.status) && !met(prev.status))) byKey.set(key, { ...c, agreement: a.reference });
        }
    }
    const uniqueConditions = [...byKey.values()].sort((a, b) => Number(a.category ?? 99) - Number(b.category ?? 99));
    const satisfied = uniqueConditions.filter((c) => ['satisfaite', 'levee', 'non_applicable'].includes(c.status)).length;
    return (
        <>
            <div role="tablist" aria-label="Sous-onglets du financement" className={cn('border-dgf-line flex items-center gap-1 overflow-x-auto border-b', subs.length < 2 && 'hidden')}>
                {(
                    [
                        ['conventions', 'Conventions'],
                        ['conditions', 'Conditions et échéances'],
                        ['mouvements', 'Engagements et décaissements'],
                        ['contrepartie', 'Contrepartie'],
                    ] as [FinTab, string][]
                ).filter(([k]) => subs.includes(k)).map(([k, l]) => (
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
                {ask && <div className="ml-auto shrink-0 py-1.5 pl-3">{ask}</div>}
            </div>
            {children}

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
                            {satisfied} / {uniqueConditions.length || 6}
                        </b>{' '}
                        conditions satisfaites
                    </p>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-white/10">
                        <span
                            className="bg-dgf-green block h-full rounded-full"
                            style={{ width: `${uniqueConditions.length ? (satisfied / uniqueConditions.length) * 100 : 0}%` }}
                        />
                    </span>
                    {uniqueConditions.length === 0 ? (
                        <p className="text-dgf-muted mt-3 text-sm">Les six conditions sont créées à la saisie de la date de signature.</p>
                    ) : (
                        <ul className="divide-dgf-rule mt-3 divide-y">
                            {uniqueConditions.map((c) => (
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
                                    <li key={f.reference} className="grid gap-2 py-3">
                                        <span className="flex flex-wrap justify-between gap-2">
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
                                        </span>
                                        {/* the circuit, step by step: who holds it, since when, for how long against the target */}
                                        <ol className="grid gap-1.5 sm:grid-cols-3 xl:grid-cols-6" aria-label={`Circuit du dossier ${f.reference}`}>
                                            {f.stages.map((st) => {
                                                const over = st.target !== null && st.days !== null && st.days > st.target;
                                                return (
                                                    <li
                                                        key={st.code}
                                                        title={[st.action, st.documents && `Pièces : ${st.documents}`].filter(Boolean).join(' — ')}
                                                        className={cn(
                                                            'rounded-xl p-2 text-[0.7rem] ring-1',
                                                            st.status === 'franchie'
                                                                ? 'bg-[#EAF5EE] ring-[#CFE6D9] dark:bg-[#27865B]/15'
                                                                : st.status === 'en_cours'
                                                                  ? over
                                                                      ? 'bg-[#FDECEA] ring-[#F5C2BD] dark:bg-[#B42318]/20'
                                                                      : 'bg-[#FFF1E5] ring-[#F2D3B4] dark:bg-[#E98735]/15'
                                                                  : st.status === 'a_venir'
                                                                    ? 'bg-white ring-[#EFEEEA] dark:bg-white/5 dark:ring-white/10'
                                                                    : 'bg-[#FDECEA] ring-[#F5C2BD]',
                                                        )}
                                                    >
                                                        <b className="text-dgf-ink block">
                                                            {st.code}. {st.actor}
                                                        </b>
                                                        <span className="text-dgf-muted block">
                                                            {STAGE[st.status] ?? st.status}
                                                            {st.days !== null && ` · ${st.days} j${st.target ? ` / ${st.target} j` : ''}`}
                                                        </span>
                                                        {st.entry && (
                                                            <span className="text-dgf-muted block">
                                                                {date(st.entry)}
                                                                {st.exit ? ` → ${date(st.exit)}` : ' → …'}
                                                            </span>
                                                        )}
                                                    </li>
                                                );
                                            })}
                                        </ol>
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
                        <Link href="/exonerations/contrepartie" className="dgf-link">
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
            <p className="text-dgf-muted text-[0.8rem] font-semibold">{label}</p>
            <div className="mt-1">{children}</div>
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
            <span className="rounded-md border bg-[#F4F5F7] px-2 py-1 text-sm font-semibold dark:bg-white/5" aria-label="Devise">
                FCFA
            </span>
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

/** Blockers raised by the UGP on this record, open or lifted (PROJECT_BASELINE § 8). */
function BlockerList({ blockers }: { blockers: Blocker[] }) {
    if (blockers.length === 0) return null;
    return (
        <Section title="Blocages signalés" aside={`${blockers.filter((b) => b.status === 'ouvert').length} ouvert(s)`}>
            <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                {blockers.map((b) => (
                    <li key={b.id} className="grid gap-1 py-2.5 md:grid-cols-[minmax(0,1fr)_10rem]">
                        <span className="min-w-0">
                            <b>{b.kind}</b>
                            {b.target && ` · ${b.target}`}
                            <span className="text-dgf-muted block text-xs">
                                {b.description} · signalé par {b.reporter ?? 'l’UGP'} le {date(b.since)}
                                {b.resolution && ` · ${b.resolution}`}
                            </span>
                        </span>
                        <span>
                            <Tag tone={b.status === 'ouvert' ? 'danger' : 'done'}>{b.status === 'ouvert' ? 'Ouvert' : `Levé le ${date(b.resolvedAt)}`}</Tag>
                        </span>
                    </li>
                ))}
            </ul>
        </Section>
    );
}
