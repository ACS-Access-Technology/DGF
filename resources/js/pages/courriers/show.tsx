import { Btn, btnLink, Field, Initials, SelectInput, TextInput } from '@/components/dgf/form';
import { DemoNotice, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, dueIn, MAIL_TONE } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Check, CornerDownRight, FileSignature, History, Lock, MessageSquare, Printer, Send, Shuffle, Stamp, UserPlus } from 'lucide-react';
import { type ReactNode, useState } from 'react';

type User = { id: number; name: string };
type Line = {
    id: number; user: User | null; assigner: User | null; structure: string | null; instruction: string | null; due_on: string | null; active: boolean;
    done_at: string | null; done_note: string | null; ended_at: string | null; ended_reason: string | null; replaced_by_id: number | null; created_at: string;
};
type MailLink = { id: number; number: string; subject: string; direction: string };
type Mail = {
    id: number; number: string; direction: string; subject: string; sender: string | null; recipient: string | null; received_on: string | null; created_at: string;
    priority: string; confidentiality: string; status: string; body: string | null; refs: Record<string, string> | null; folder: string | null; template: string | null;
    acknowledged_at: string | null; sent_at: string | null; processed_at: string | null; dispatch_mode: string | null; dispatch_reference: string | null; is_demo: boolean;
    project: { id: number; code: string; title: string } | null; type: { label: string } | null; creator: User | null; related: MailLink | null; replies: MailLink[];
    assignments: Line[];
    workflow: { id: number; status: string; current_position: number; actions: { id: number; action: string; reason: string | null; created_at: string; user: User | null }[] } | null;
    comments: { id: number; body: string; created_at: string; user: User | null }[];
};
type Labels = { statuses: Record<string, string>; priorities: Record<string, string>; refs: Record<string, string>; dispatch_modes: Record<string, string>; templates: Record<string, { label: string }> };
type Props = {
    mail: Mail; steps: { position: number; role: string; days: number }[] | null; users: User[]; structures: string[]; canAssign: boolean; canSend: boolean; canValidate: boolean;
    myLines: number[]; waitingFor: string | null; labels: Labels;
};

const clean = (s: string | null | undefined) => (s ?? '—').replace(/\s*—\s*(démonstration|fictif)$/u, '');
const when = (iso: string | null) => (iso ? `${date(iso)} ${iso.slice(11, 16)}` : '—');
const ACTION: Record<string, string> = { valider: 'Visa accordé', rejeter: 'Rejet', retourner: 'Retour pour correction' };

export default function MailShow(props: Props) {
    const { mail, labels, canAssign, myLines } = props;
    const incoming = mail.direction === 'entrant';
    const Dir = incoming ? ArrowDownLeft : mail.direction === 'sortant' ? ArrowUpRight : FileSignature;
    const active = mail.assignments.filter((l) => l.active);
    const history = mail.assignments.filter((l) => !l.active);

    return (
        <AppLayout breadcrumbs={[{ title: 'Courriers', href: '/courriers' }, { title: mail.number, href: `/courriers/${mail.id}` }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={Dir}
                    eyebrow={`${mail.number} · ${{ entrant: 'Registre arrivée', sortant: 'Registre départ', interne: 'Note interne' }[mail.direction] ?? mail.direction}`}
                    title={clean(mail.subject)}
                    meta={[clean(mail.type?.label), labels.priorities[mail.priority], mail.confidentiality === 'confidentiel' ? 'Confidentiel' : null, mail.folder].filter(Boolean).join(' · ')}
                    actions={
                        <>
                            <Link href={`/courriers?register=${mail.direction}`} className={btnLink('secondary')}><ArrowLeft className="size-4" /> Registre</Link>
                            {incoming && <a href={`/courriers/${mail.id}/accuse`} target="_blank" rel="noreferrer" className={btnLink('secondary')}><Printer className="size-4" /> Accusé de réception</a>}
                        </>
                    }
                />
                {mail.is_demo && <DemoNotice />}
                <Progress {...props} />

                <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                    <div className="grid content-start gap-5">
                        <Card title="Identification" icon={Stamp}>
                            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                                <Item label={incoming ? 'Expéditeur' : 'Destinataire'}>{clean(incoming ? mail.sender : mail.recipient)}</Item>
                                <Item label={incoming ? 'Reçu le' : 'Rédigé le'}>{date(mail.received_on ?? mail.created_at)}</Item>
                                <Item label="Projet">{mail.project ? <Link href={`/projets/${mail.project.id}`} className="font-mono text-[#9C5118] hover:underline">{mail.project.code}</Link> : '—'}</Item>
                                <Item label="Enregistré par">{mail.creator?.name ?? '—'}</Item>
                                {incoming && <Item label="Accusé de réception">{when(mail.acknowledged_at)}</Item>}
                                {mail.processed_at && <Item label="Traité le">{when(mail.processed_at)}</Item>}
                                {mail.sent_at && <Item label="Envoyé le">{when(mail.sent_at)} · {labels.dispatch_modes[mail.dispatch_mode ?? ''] ?? mail.dispatch_mode}{mail.dispatch_reference ? ` · ${mail.dispatch_reference}` : ''}</Item>}
                                {mail.confidentiality === 'confidentiel' && <Item label="Confidentialité"><span className="inline-flex items-center gap-1 text-[#B42318]"><Lock className="size-3.5" /> visible des décideurs et des agents imputés</span></Item>}
                            </dl>
                            <div className="mt-4 grid gap-2 sm:grid-cols-2">
                                {Object.entries(labels.refs).map(([k, label]) => (
                                    <div key={k} className={cn('min-w-0 rounded-xl px-3 py-2', mail.refs?.[k] ? 'bg-[#FFF1E5]' : 'bg-[#F7F6F3]')}>
                                        <p className="text-[0.66rem] font-semibold text-dgf-muted">{label}</p>
                                        <p className={cn('font-mono text-xs break-words', mail.refs?.[k] ? 'font-bold text-[#9C5118]' : 'text-dgf-muted')}>{mail.refs?.[k] ?? 'non renseignée'}</p>
                                    </div>
                                ))}
                            </div>
                        </Card>
                        <Card title={incoming ? 'Résumé' : 'Texte du courrier'} icon={FileSignature} aside={mail.template ? <span className="text-xs text-dgf-muted">modèle : {labels.templates[mail.template]?.label}</span> : null}>
                            <p className="rounded-2xl bg-white p-4 text-sm leading-relaxed whitespace-pre-line ring-1 ring-[#EFEEEA]">{mail.body || '—'}</p>
                        </Card>
                        {(mail.related || mail.replies.length > 0) && (
                            <Card title="Courriers liés" icon={CornerDownRight}>
                                <ul className="grid gap-2">
                                    {mail.related && <LinkedMail m={mail.related} label="En réponse à" />}
                                    {mail.replies.map((r) => <LinkedMail key={r.id} m={r} label="Réponse ou relance" />)}
                                </ul>
                            </Card>
                        )}
                        <Notes mail={mail} />
                    </div>

                    <div className="grid content-start gap-5">
                        {(incoming || active.length > 0 || canAssign) && (
                            <Card title="Imputations" icon={UserPlus} tone="orange">
                                {active.length === 0 ? (
                                    <p className="rounded-2xl bg-white/70 p-4 text-sm text-dgf-muted">Aucune imputation en cours.</p>
                                ) : (
                                    <ul className="grid gap-2.5">
                                        {active.map((l) => <ActiveLine key={l.id} line={l} mine={myLines.includes(l.id)} canAssign={canAssign} users={props.users} />)}
                                    </ul>
                                )}
                                {canAssign && <AssignForm mail={mail} users={props.users} structures={props.structures} />}
                            </Card>
                        )}
                        {mail.workflow && <Circuit {...props} />}
                        {props.canSend && <SendForm mail={mail} modes={labels.dispatch_modes} />}
                        {history.length > 0 && (
                            <Card title="Historique des réaffectations" icon={History}>
                                <ol className="grid gap-2">
                                    {history.map((l) => {
                                        const next = mail.assignments.find((x) => x.id === l.replaced_by_id);
                                        return (
                                            <li key={l.id} className="rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-[#EFEEEA]">
                                                <p className="font-semibold"><span className="line-through decoration-[#B42318]/60">{l.user?.name}</span> → {next?.user?.name ?? '—'}</p>
                                                <p className="text-dgf-muted">{when(l.ended_at)} · {l.ended_reason}</p>
                                            </li>
                                        );
                                    })}
                                </ol>
                            </Card>
                        )}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}

/* ------------------------------------------------------------------ progress rail */

function Progress({ mail, steps, labels }: Props) {
    const s = mail.status;
    const wf = mail.workflow;
    const stages: { label: string; done: boolean; current?: boolean; danger?: boolean }[] =
        mail.direction === 'entrant'
            ? [
                  { label: 'Enregistré', done: true },
                  { label: 'Imputé', done: ['impute', 'traite', 'clos'].includes(s), current: s === 'impute' },
                  { label: 'Traité', done: ['traite', 'clos'].includes(s) },
              ]
            : [
                  { label: 'Rédigé', done: true },
                  ...(steps ?? []).map((st) => ({
                      label: `Visa · ${st.role.split('/')[0].replace(/\(.*\)/, '').trim()}`,
                      done: !!wf && (wf.status === 'valide' || st.position < wf.current_position),
                      current: !!wf && wf.status === 'en_cours' && st.position === wf.current_position,
                      danger: !!wf && wf.status === 'rejete' && st.position === wf.current_position,
                  })),
                  ...(mail.direction === 'sortant' ? [{ label: 'Envoyé', done: s === 'clos' }] : [{ label: 'Diffusée', done: s === 'valide' }]),
              ];
    return (
        <ol className="flex flex-wrap items-center gap-2 rounded-3xl bg-gradient-to-r from-[#FFF1E5] via-[#FFF8F1] to-[#EAF5EE] p-3 ring-1 ring-[#F2D3B4]" aria-label="Avancement du courrier">
            {stages.map((st, i) => (
                <li key={st.label} className="flex min-w-0 items-center gap-2">
                    {i > 0 && <span aria-hidden className={cn('h-0.5 w-6 rounded-full', st.done || st.current ? 'bg-[#E98735]' : 'bg-[#E3DED6]')} />}
                    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold',
                        st.danger ? 'bg-[#B42318] text-white' : st.done ? 'bg-[#27865B] text-white' : st.current ? 'bg-[#E98735] text-[#273142] ring-4 ring-[#E98735]/20' : 'bg-white text-dgf-muted ring-1 ring-[#E8E7E3]')}>
                        {st.done && <Check className="size-3.5" />} {st.label}
                    </span>
                </li>
            ))}
            <li className="ml-auto">
                <span className={cn('rounded-full px-3 py-1.5 text-xs font-bold', MAIL_TONE[s] ?? MAIL_TONE.enregistre)}>{labels.statuses[s] ?? s}</span>
            </li>
        </ol>
    );
}

/* ------------------------------------------------------------------ assignments */

function ActiveLine({ line, mine, canAssign, users }: { line: Line; mine: boolean; canAssign: boolean; users: User[] }) {
    const [mode, setMode] = useState<'none' | 'done' | 'move'>('none');
    const done = useForm({ note: '' });
    const move = useForm({ user_id: '', reason: '' });
    const late = !line.done_at && line.due_on && dueIn(line.due_on).startsWith('dépassée');
    return (
        <li className={cn('rounded-2xl bg-white p-3 ring-1', late ? 'ring-[#F5B4AE]' : line.done_at ? 'ring-[#CFE6D9]' : 'ring-[#F2D3B4]')}>
            <div className="flex items-start gap-3">
                <Initials name={line.user?.name ?? '?'} tone={line.done_at ? 'green' : 'orange'} />
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold break-words">{line.user?.name}</p>
                    <p className="text-xs break-words text-dgf-muted">{line.structure ?? 'Structure non précisée'} · imputé par {line.assigner?.name ?? '—'} le {date(line.created_at)}</p>
                    {line.instruction && <p className="mt-1.5 rounded-lg bg-[#FFF8F1] px-2.5 py-1.5 text-xs break-words">« {line.instruction} »</p>}
                    {line.done_at ? (
                        <p className="mt-1.5 text-xs font-semibold text-[#1F6E4A]">Traité le {date(line.done_at)}{line.done_note ? ` · ${line.done_note}` : ''}</p>
                    ) : (
                        line.due_on && <p className={cn('mt-1.5 text-xs font-semibold', late ? 'text-[#B42318]' : 'text-[#9C5118]')}>Échéance {date(line.due_on)} · {dueIn(line.due_on)}</p>
                    )}
                </div>
            </div>
            {!line.done_at && (mine || canAssign) && mode === 'none' && (
                <div className="mt-2 flex flex-wrap justify-end gap-2">
                    {(mine || canAssign) && <Btn variant="green" icon={Check} className="h-8 px-3 text-xs" onClick={() => setMode('done')}>Marquer traité</Btn>}
                    {canAssign && <Btn variant="secondary" icon={Shuffle} className="h-8 px-3 text-xs" onClick={() => setMode('move')}>Réaffecter</Btn>}
                </div>
            )}
            {mode === 'done' && (
                <form className="mt-2 grid gap-2" onSubmit={(e) => { e.preventDefault(); done.post(`/imputations/${line.id}/traiter`, { preserveScroll: true }); }}>
                    <TextInput placeholder="Suite donnée (facultatif)" value={done.data.note} onChange={(e) => done.setData('note', e.target.value)} />
                    <div className="flex justify-end gap-2">
                        <Btn type="button" variant="ghost" className="h-8 text-xs" onClick={() => setMode('none')}>Annuler</Btn>
                        <Btn variant="green" className="h-8 text-xs" busy={done.processing}>Confirmer</Btn>
                    </div>
                </form>
            )}
            {mode === 'move' && (
                <form className="mt-2 grid gap-2" onSubmit={(e) => { e.preventDefault(); move.post(`/imputations/${line.id}/reaffecter`, { preserveScroll: true }); }}>
                    <SelectInput required value={move.data.user_id} onChange={(e) => move.setData('user_id', e.target.value)} aria-label="Nouveau destinataire">
                        <option value="">Nouveau destinataire…</option>
                        {users.filter((u) => u.id !== line.user?.id).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </SelectInput>
                    <TextInput required placeholder="Motif de la réaffectation (obligatoire)" value={move.data.reason} onChange={(e) => move.setData('reason', e.target.value)} />
                    {(move.errors.user_id || move.errors.reason) && <p className="text-xs text-dgf-danger">{move.errors.user_id ?? move.errors.reason}</p>}
                    <div className="flex justify-end gap-2">
                        <Btn type="button" variant="ghost" className="h-8 text-xs" onClick={() => setMode('none')}>Annuler</Btn>
                        <Btn className="h-8 text-xs" busy={move.processing}>Réaffecter</Btn>
                    </div>
                </form>
            )}
        </li>
    );
}

function AssignForm({ mail, users, structures }: { mail: Mail; users: User[]; structures: string[] }) {
    const [open, setOpen] = useState(mail.assignments.length === 0);
    const form = useForm({ user_ids: [] as number[], structure: '', instruction: '', due_on: '' });
    const toggle = (id: number) => form.setData('user_ids', form.data.user_ids.includes(id) ? form.data.user_ids.filter((x) => x !== id) : [...form.data.user_ids, id]);
    if (!open) return <Btn variant="secondary" icon={UserPlus} className="mt-3 w-full" onClick={() => setOpen(true)}>Imputer à d’autres agents</Btn>;
    return (
        <form className="mt-3 grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-[#F2D3B4]" onSubmit={(e) => { e.preventDefault(); form.post(`/courriers/${mail.id}/imputer`, { preserveScroll: true, onSuccess: () => form.reset() }); }}>
            <fieldset>
                <legend className="mb-1.5 text-xs font-semibold text-[#5F6B7C]">Agents destinataires ({form.data.user_ids.length})</legend>
                <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                    {users.map((u) => {
                        const on = form.data.user_ids.includes(u.id);
                        return (
                            <button key={u.id} type="button" aria-pressed={on} onClick={() => toggle(u.id)} className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', on ? 'bg-[#E98735] text-[#273142]' : 'bg-[#F4F3F0] text-[#3A4354] hover:bg-[#FFF1E5]')}>
                                {u.name}
                            </button>
                        );
                    })}
                </div>
                {form.errors.user_ids && <p className="mt-1 text-xs text-dgf-danger">{form.errors.user_ids}</p>}
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Direction, sous-direction ou service">{(id) => (
                    <>
                        <TextInput id={id} list="structures" value={form.data.structure} onChange={(e) => form.setData('structure', e.target.value)} />
                        <datalist id="structures">{structures.map((s) => <option key={s} value={s} />)}</datalist>
                    </>
                )}</Field>
                <Field label="Délai de traitement" error={form.errors.due_on}>{(id) => <TextInput id={id} type="date" value={form.data.due_on} onChange={(e) => form.setData('due_on', e.target.value)} />}</Field>
            </div>
            <Field label="Instruction">{(id) => <TextInput id={id} value={form.data.instruction} onChange={(e) => form.setData('instruction', e.target.value)} />}</Field>
            <Btn icon={UserPlus} busy={form.processing} disabled={!form.data.user_ids.length}>Imputer</Btn>
        </form>
    );
}

/* ------------------------------------------------------------------ visa circuit and dispatch */

function Circuit({ mail, steps, canValidate, waitingFor }: Props) {
    const wf = mail.workflow!;
    const act = useForm({ action: 'valider', reason: '' });
    return (
        <Card title="Circuit de visa" icon={Stamp} tone="green">
            <ol className="grid gap-2">
                {(steps ?? []).map((st) => {
                    const done = wf.status === 'valide' || st.position < wf.current_position;
                    const current = wf.status === 'en_cours' && st.position === wf.current_position;
                    return (
                        <li key={st.position} className={cn('flex items-center gap-3 rounded-xl px-3 py-2 text-sm', done ? 'bg-[#27865B] text-white' : current ? 'bg-white ring-2 ring-[#E98735]' : 'bg-white/70 text-dgf-muted')}>
                            <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold', done ? 'bg-white/25' : 'bg-[#F4F3F0] text-[#3A4354]')}>{done ? <Check className="size-3.5" /> : st.position}</span>
                            <span className="min-w-0 flex-1 break-words">{st.role}</span>
                            <span className="shrink-0 text-xs opacity-80">{st.days} j</span>
                        </li>
                    );
                })}
            </ol>
            {wf.actions.length > 0 && (
                <ul className="mt-3 grid gap-1.5 border-t border-[#CFE6D9] pt-3 text-xs">
                    {wf.actions.map((a) => (
                        <li key={a.id} className="break-words"><b>{ACTION[a.action] ?? a.action}</b> · {a.user?.name} · {when(a.created_at)}{a.reason ? ` — ${a.reason}` : ''}</li>
                    ))}
                </ul>
            )}
            {waitingFor && <p className="mt-3 rounded-xl bg-white/70 px-3 py-2 text-xs">En attente du visa : <b>{waitingFor}</b></p>}
            {canValidate && (
                <form className="mt-3 grid gap-2 rounded-2xl bg-white p-3 ring-1 ring-[#CFE6D9]" onSubmit={(e) => { e.preventDefault(); act.post(`/circuits/${wf.id}`, { preserveScroll: true }); }}>
                    <div className="grid grid-cols-3 gap-1">
                        {Object.entries(ACTION).map(([k, v]) => (
                            <button key={k} type="button" aria-pressed={act.data.action === k} onClick={() => act.setData('action', k)}
                                className={cn('rounded-xl px-2 py-1.5 text-xs font-semibold', act.data.action === k ? (k === 'valider' ? 'bg-[#27865B] text-white' : 'bg-[#B42318] text-white') : 'bg-[#F4F3F0]')}>
                                {k === 'valider' ? 'Viser' : v}
                            </button>
                        ))}
                    </div>
                    <TextInput placeholder={act.data.action === 'valider' ? 'Observation (facultatif)' : 'Motif (obligatoire)'} required={act.data.action !== 'valider'} value={act.data.reason} onChange={(e) => act.setData('reason', e.target.value)} />
                    {act.errors.reason && <p className="text-xs text-dgf-danger">{act.errors.reason}</p>}
                    <Btn variant="green" busy={act.processing}>Enregistrer la décision</Btn>
                </form>
            )}
            <p className="mt-3 text-[0.7rem] text-dgf-muted">Visa électronique tracé dans la plateforme. La signature par certificat d’un prestataire agréé (COU-10) n’est pas branchée.</p>
        </Card>
    );
}

function SendForm({ mail, modes }: { mail: Mail; modes: Record<string, string> }) {
    const form = useForm({ dispatch_mode: '', dispatch_reference: '', recipient: mail.recipient ?? '' });
    return (
        <Card title="Enregistrer l’envoi" icon={Send} tone="orange">
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); form.post(`/courriers/${mail.id}/envoyer`, { preserveScroll: true }); }}>
                <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Mode d’envoi" error={form.errors.dispatch_mode}>{(id) => (
                        <SelectInput id={id} required value={form.data.dispatch_mode} onChange={(e) => form.setData('dispatch_mode', e.target.value)}>
                            <option value="">Choisir…</option>
                            {Object.entries(modes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </SelectInput>
                    )}</Field>
                    <Field label="Référence (bordereau, accusé…)">{(id) => <TextInput id={id} value={form.data.dispatch_reference} onChange={(e) => form.setData('dispatch_reference', e.target.value)} />}</Field>
                </div>
                <Field label="Destinataire">{(id) => <TextInput id={id} value={form.data.recipient} onChange={(e) => form.setData('recipient', e.target.value)} />}</Field>
                <Btn icon={Send} busy={form.processing}>Envoyer et clore</Btn>
            </form>
        </Card>
    );
}

/* ------------------------------------------------------------------ notes */

function Notes({ mail }: { mail: Mail }) {
    const form = useForm({ commentable_type: 'correspondence', commentable_id: mail.id, body: '' });
    return (
        <Card title="Annotations et échanges" icon={MessageSquare}>
            {mail.comments.length > 0 && (
                <ul className="mb-3 grid gap-2">
                    {mail.comments.map((c) => (
                        <li key={c.id} className="flex gap-2.5">
                            <Initials name={c.user?.name ?? '?'} tone="ink" className="size-8 text-[0.62rem]" />
                            <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-white px-3 py-2 ring-1 ring-[#EFEEEA]">
                                <p className="text-xs text-dgf-muted"><b className="text-[#273142]">{c.user?.name}</b> · {when(c.created_at)}</p>
                                <p className="text-sm break-words whitespace-pre-line">{c.body}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); form.post('/commentaires', { preserveScroll: true, onSuccess: () => form.reset('body') }); }}>
                <TextInput required placeholder="Ajouter une annotation…" value={form.data.body} onChange={(e) => form.setData('body', e.target.value)} className="min-w-0 flex-1" aria-label="Annotation" />
                <Btn variant="secondary" busy={form.processing}>Ajouter</Btn>
            </form>
        </Card>
    );
}

/* ------------------------------------------------------------------ bits */

function Card({ title, icon: Icon, tone, aside, children }: { title: string; icon: typeof Stamp; tone?: 'orange' | 'green'; aside?: ReactNode; children: ReactNode }) {
    return (
        <section className={cn('min-w-0 rounded-3xl p-5 ring-1', tone === 'orange' ? 'bg-gradient-to-b from-[#FFF1E5] to-[#FFF8F1] ring-[#F2D3B4]' : tone === 'green' ? 'bg-gradient-to-b from-[#EAF5EE] to-[#F5FAF7] ring-[#CFE6D9]' : 'bg-[#FAF6F0] ring-[#EFE6DA]')}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                    <span className={cn('flex size-7 items-center justify-center rounded-lg', tone === 'green' ? 'bg-[#27865B] text-white' : 'bg-[#E98735] text-[#273142]')}><Icon className="size-4" /></span>
                    {title}
                </h2>
                {aside}
            </div>
            {children}
        </section>
    );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="min-w-0">
            <dt className="text-xs text-dgf-muted">{label}</dt>
            <dd className="font-semibold break-words">{children}</dd>
        </div>
    );
}

function LinkedMail({ m, label }: { m: MailLink; label: string }) {
    return (
        <li>
            <Link href={`/courriers/${m.id}`} className="flex min-w-0 items-center gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-[#EFEEEA] hover:ring-[#E98735]">
                <CornerDownRight className="size-4 shrink-0 text-[#E98735]" />
                <span className="min-w-0 flex-1">
                    <span className="block text-[0.68rem] text-dgf-muted">{label}</span>
                    <span className="block text-sm font-semibold break-words"><span className="font-mono text-xs text-[#9C5118]">{m.number}</span> · {clean(m.subject)}</span>
                </span>
            </Link>
        </li>
    );
}
