import { Btn, Field, Initials, SelectInput, Tabs, TextInput } from '@/components/dgf/form';
import { CountUp } from '@/components/dgf/count-up';
import { DemoNotice, Empty, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, dueIn, MAIL_TONE as STATUS_TONE } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router, useForm } from '@inertiajs/react';
import { AlarmClock, ArrowDownLeft, ArrowUpRight, CheckCheck, FileSignature, Inbox, Lock, Mail, Plus, Search, Timer, UserRound, X } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';

type Register = 'entrant' | 'sortant' | 'interne' | 'moi';
type Row = {
    id: number; number: string; direction: string; subject: string; party: string | null; project: string | null; type: string | null; priority: string; confidential: boolean;
    status: string; date: string; related: string | null; assignees: { name: string; due: string | null; done: boolean }[]; late: boolean;
};
type Dashboard = {
    counts: { attente: number; cours: number; retard: number; traites: number; entrant: number; sortant: number; interne: number; averageDays: number | null };
    byStructure: { label: string; open: number; late: number; done: number; averageDays: number | null }[];
    byType: { label: string; count: number; averageDays: number | null }[];
    monthly: { period: string; entrant: number; sortant: number; interne: number }[];
};
type Options = {
    statuses: Record<string, string>; priorities: Record<string, string>; confidentiality: Record<string, string>; refs: Record<string, string>; templates: Record<string, string>;
    types: { id: number; label: string }[]; projects: { id: number; code: string }[]; related: { id: number; number: string; subject: string }[];
};
type Props = {
    register: Register; mails: { data: Row[]; links: { url: string | null; label: string; active: boolean }[]; total: number }; dashboard: Dashboard; mine: number;
    filters: Record<string, string | undefined>; canCreate: boolean; options: Options;
};

const clean = (s: string | null | undefined) => (s ?? '—').replace(/\s*—\s*(démonstration|fictif)$/u, '');
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const RAIL: Record<string, string> = { urgente: 'bg-[#C2410C]', haute: 'bg-[#E98735]', normale: 'bg-[#E8E7E3]' };

export default function Mails(props: Props) {
    const { register, mails, dashboard: D, filters, options, canCreate, mine } = props;
    const [creating, setCreating] = useState(false);
    const go = (next: Record<string, string | undefined>) => router.get('/courriers', { register, ...filters, ...next }, { preserveState: true, preserveScroll: true });

    return (
        <AppLayout breadcrumbs={[{ title: 'Courriers', href: '/courriers' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={Mail}
                    eyebrow="Module 03 · Gestion électronique du courrier"
                    title="Registres du courrier"
                    meta={`${D.counts.entrant} arrivée(s) · ${D.counts.sortant} départ(s) · ${D.counts.interne} note(s) interne(s) · délai moyen de traitement ${D.counts.averageDays ?? '—'} j`}
                    actions={canCreate && <Btn icon={Plus} onClick={() => setCreating(true)}>Nouveau courrier</Btn>}
                />
                <DemoNotice />

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Counter icon={Inbox} label="En attente d’imputation" value={D.counts.attente} tone="ink" onClick={() => go({ register: 'entrant', status: 'enregistre', late: undefined })} />
                    <Counter icon={Timer} label="En cours" value={D.counts.cours} tone="orange" onClick={() => go({ status: 'impute', late: undefined })} />
                    <Counter icon={AlarmClock} label="En retard" value={D.counts.retard} tone="alert" onClick={() => go({ late: '1', status: undefined })} />
                    <Counter icon={CheckCheck} label="Traités ou envoyés" value={D.counts.traites} tone="green" onClick={() => go({ status: register === 'sortant' ? 'clos' : 'traite', late: undefined })} />
                </div>

                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,0.9fr)]">
                    <Panel title="Volumes mensuels" hint="six derniers mois, par registre">
                        <Volumes months={D.monthly} />
                    </Panel>
                    <Panel title="Charge par structure" hint="imputations ouvertes, en retard, délai moyen">
                        {D.byStructure.length === 0 ? (
                            <Empty>Aucune imputation.</Empty>
                        ) : (
                            <ul className="grid gap-2.5">
                                {D.byStructure.map((s) => {
                                    const max = Math.max(...D.byStructure.map((x) => x.open + x.done), 1);
                                    return (
                                        <li key={s.label} className="min-w-0">
                                            <p className="flex items-baseline justify-between gap-2 text-xs">
                                                <span className="min-w-0 truncate font-semibold" title={s.label}>{s.label}</span>
                                                <span className="shrink-0 text-dgf-muted">{s.averageDays === null ? '—' : `${s.averageDays} j`}</span>
                                            </p>
                                            <span className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-[#F1EFEA]">
                                                <span className="bg-[#B42318]" style={{ width: `${(s.late / max) * 100}%` }} />
                                                <span className="bg-[#E98735]" style={{ width: `${((s.open - s.late) / max) * 100}%` }} />
                                                <span className="bg-[#27865B]" style={{ width: `${(s.done / max) * 100}%` }} />
                                            </span>
                                            <p className="mt-0.5 text-[0.68rem] text-dgf-muted">{s.open} ouverte(s) · {s.late} en retard · {s.done} traitée(s)</p>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </Panel>
                    <Panel title="Délais par type" hint="réception → traitement">
                        <ul className="grid gap-2">
                            {D.byType.map((t) => (
                                <li key={t.label} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-[#EFEEEA]">
                                    <span className="min-w-0 truncate">{clean(t.label)}</span>
                                    <span className="shrink-0 text-xs text-dgf-muted">{t.count} · <b className="text-[#273142]">{t.averageDays === null ? '—' : `${t.averageDays} j`}</b></span>
                                </li>
                            ))}
                        </ul>
                    </Panel>
                </div>

                <Tabs<Register>
                    label="Registres"
                    value={register}
                    onChange={(r) => router.get('/courriers', { register: r })}
                    tabs={[
                        { key: 'entrant', label: 'Arrivée', icon: ArrowDownLeft, count: D.counts.entrant },
                        { key: 'sortant', label: 'Départ', icon: ArrowUpRight, count: D.counts.sortant },
                        { key: 'interne', label: 'Notes internes', icon: FileSignature, count: D.counts.interne },
                        { key: 'moi', label: 'Mes imputations', icon: UserRound, count: mine },
                    ]}
                />

                <form
                    onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); go({ q: (new FormData(e.currentTarget).get('q') as string) || undefined }); }}
                    className="grid gap-3 rounded-3xl bg-gradient-to-r from-[#FFF1E5] to-[#EEF6F1] p-4 ring-1 ring-[#F2D3B4] md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]"
                >
                    <label className="relative min-w-0">
                        <span className="sr-only">Rechercher</span>
                        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dgf-muted" />
                        <TextInput name="q" defaultValue={filters.q ?? ''} placeholder="Numéro, objet, expéditeur ou destinataire" className="h-10 bg-white pl-9" />
                    </label>
                    <Pick label="Statut" value={filters.status} onChange={(v) => go({ status: v })} options={options.statuses} />
                    <Pick label="Priorité" value={filters.priority} onChange={(v) => go({ priority: v })} options={options.priorities} />
                    <Pick label="Projet" value={filters.project_id} onChange={(v) => go({ project_id: v })} options={Object.fromEntries(options.projects.map((p) => [p.id, p.code]))} />
                    <div className="flex gap-2">
                        <button type="button" aria-pressed={filters.late === '1'} onClick={() => go({ late: filters.late === '1' ? undefined : '1' })}
                            className={cn('dgf-btn inline-flex h-10 items-center gap-1.5 px-3 text-sm font-semibold', filters.late === '1' ? 'bg-[#B42318] text-white' : 'bg-white text-[#B42318] ring-1 ring-[#F5B4AE]')}>
                            <AlarmClock className="size-4" /> En retard
                        </button>
                        <Btn type="button" variant="ghost" icon={X} onClick={() => router.get('/courriers', { register })} aria-label="Effacer les filtres" />
                    </div>
                </form>

                <section className="rounded-3xl bg-[#FAF6F0] p-3 ring-1 ring-[#EFE6DA] md:p-4">
                    {mails.data.length === 0 ? (
                        <Empty>Aucun courrier dans ce registre pour ces critères.</Empty>
                    ) : (
                        <ul className="grid gap-2">
                            {mails.data.map((m) => <MailRow key={m.id} m={m} statuses={options.statuses} />)}
                        </ul>
                    )}
                    {mails.links.length > 3 && (
                        <nav aria-label="Pagination" className="mt-4 flex flex-wrap justify-center gap-1">
                            {mails.links.map((l, i) => (
                                <Link key={i} href={l.url ?? '#'} preserveScroll className={cn('dgf-btn min-w-9 px-3 py-1.5 text-center text-sm', l.active ? 'bg-[#E98735] font-bold text-[#273142]' : 'bg-white ring-1 ring-[#E8E7E3]', !l.url && 'pointer-events-none opacity-40')}>
                                    {l.label.replace('&laquo; Previous', '‹').replace('Next &raquo;', '›')}
                                </Link>
                            ))}
                        </nav>
                    )}
                </section>
            </div>
            {creating && <CreateMail options={options} register={register} onClose={() => setCreating(false)} />}
        </AppLayout>
    );
}

function MailRow({ m, statuses }: { m: Row; statuses: Record<string, string> }) {
    const Dir = m.direction === 'entrant' ? ArrowDownLeft : m.direction === 'sortant' ? ArrowUpRight : FileSignature;
    return (
        <li>
            <Link href={`/courriers/${m.id}`} className="group relative grid min-w-0 gap-3 overflow-hidden rounded-2xl bg-white py-3 pr-4 pl-5 ring-1 ring-[#EFEEEA] transition hover:ring-[#E98735] md:grid-cols-[9.5rem_minmax(0,1fr)_minmax(0,13rem)_8.5rem] md:items-center">
                <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1.5', RAIL[m.priority] ?? RAIL.normale)} />
                <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#9C5118]">
                        <Dir className={cn('size-3.5', m.direction === 'sortant' ? 'text-[#27865B]' : 'text-[#E98735]')} /> {m.number}
                    </p>
                    <p className="dgf-num text-xs text-dgf-muted">{date(m.date)}</p>
                </div>
                <div className="min-w-0">
                    <p className="flex items-start gap-1.5 text-sm font-semibold break-words group-hover:text-[#9C5118]">
                        {m.confidential && <Lock aria-label="Confidentiel" className="mt-0.5 size-3.5 shrink-0 text-[#B42318]" />}
                        <span className="min-w-0">{clean(m.subject)}</span>
                    </p>
                    <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-dgf-muted">
                        <span className="min-w-0 break-words">{m.direction === 'sortant' ? 'À' : 'De'} : {clean(m.party)}</span>
                        {m.project && <span className="rounded-md bg-[#FFF1E5] px-1.5 font-mono text-[0.68rem] text-[#9C5118]">{m.project}</span>}
                        {m.related && <span>↳ {m.related}</span>}
                        {m.priority !== 'normale' && <span className="font-semibold text-[#C2410C]">{m.priority === 'urgente' ? 'Urgent' : 'Priorité haute'}</span>}
                    </p>
                </div>
                <div className="flex min-w-0 items-center gap-2">
                    {m.assignees.length === 0 ? (
                        <span className="text-xs text-dgf-muted">{m.direction === 'entrant' ? 'Non imputé' : '—'}</span>
                    ) : (
                        <>
                            <span className="flex -space-x-2">
                                {m.assignees.slice(0, 3).map((a) => <Initials key={a.name} name={a.name} tone={a.done ? 'green' : 'orange'} className="size-7 text-[0.6rem] ring-2 ring-white" />)}
                            </span>
                            <span className="min-w-0 text-xs">
                                <span className="block truncate">{m.assignees.map((a) => a.name).join(', ')}</span>
                                {m.assignees.find((a) => !a.done && a.due) && (
                                    <span className={cn('block', m.late ? 'font-semibold text-[#B42318]' : 'text-dgf-muted')}>échéance {dueIn(m.assignees.find((a) => !a.done && a.due)!.due)}</span>
                                )}
                            </span>
                        </>
                    )}
                </div>
                <div className="flex items-center gap-1.5 md:justify-end">
                    {m.late && <AlarmClock aria-label="En retard" className="size-4 text-[#B42318]" />}
                    <span className={cn('rounded-full px-2.5 py-1 text-[0.7rem] font-bold whitespace-nowrap', STATUS_TONE[m.status] ?? STATUS_TONE.enregistre)}>{statuses[m.status] ?? m.status}</span>
                </div>
            </Link>
        </li>
    );
}

function CreateMail({ options, register, onClose }: { options: Options; register: Register; onClose: () => void }) {
    const form = useForm({
        direction: register === 'moi' ? 'entrant' : register, type_id: '', sender: '', recipient: '', received_on: new Date().toISOString().slice(0, 10), subject: '', project_id: '', related_id: '',
        folder: '', priority: 'normale', confidentiality: 'standard', template: '', body: '', refs: {} as Record<string, string>,
    });
    const d = form.data;
    const err = form.errors as Record<string, string | undefined>;
    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#273142]/35 backdrop-blur-[2px]" role="dialog" aria-modal aria-labelledby="new-mail" onClick={onClose}>
            <form
                onClick={(e) => e.stopPropagation()}
                onSubmit={(e) => { e.preventDefault(); form.post('/courriers'); }}
                className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-[#FFFCF8] shadow-2xl"
            >
                <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-r from-[#E98735] to-[#F19A50] px-5 py-4">
                    <h2 id="new-mail" className="font-serif text-xl font-bold text-[#273142]">Nouveau courrier</h2>
                    <button type="button" onClick={onClose} aria-label="Fermer" className="flex size-9 items-center justify-center bg-white/50 text-[#273142] hover:bg-white/80"><X className="size-4" /></button>
                </div>
                <div className="grid gap-4 p-5">
                    <div role="radiogroup" aria-label="Registre" className="grid grid-cols-3 gap-1 rounded-[18px] bg-white p-1 ring-1 ring-[#E8E7E3]">
                        {(['entrant', 'sortant', 'interne'] as const).map((k) => (
                            <button key={k} type="button" role="radio" aria-checked={d.direction === k} onClick={() => form.setData('direction', k)} className={cn('py-2 text-sm font-semibold', d.direction === k ? 'bg-[#E98735] text-[#273142]' : 'text-dgf-muted hover:bg-[#FFF1E5]')}>
                                {{ entrant: 'Arrivée', sortant: 'Départ', interne: 'Note interne' }[k]}
                            </button>
                        ))}
                    </div>
                    <Field label="Objet" error={err.subject}>{(id) => <TextInput id={id} required value={d.subject} onChange={(e) => form.setData('subject', e.target.value)} />}</Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {d.direction === 'entrant' ? (
                            <>
                                <Field label="Expéditeur" error={err.sender}>{(id) => <TextInput id={id} required value={d.sender} onChange={(e) => form.setData('sender', e.target.value)} />}</Field>
                                <Field label="Date de réception" error={err.received_on}>{(id) => <TextInput id={id} type="date" value={d.received_on} onChange={(e) => form.setData('received_on', e.target.value)} />}</Field>
                            </>
                        ) : (
                            <>
                                <Field label={d.direction === 'sortant' ? 'Destinataire' : 'Destinataires internes'} error={err.recipient}>{(id) => <TextInput id={id} required={d.direction === 'sortant'} value={d.recipient} onChange={(e) => form.setData('recipient', e.target.value)} />}</Field>
                                <Field label="Modèle" hint="pré-remplit le texte">{(id) => (
                                    <SelectInput id={id} value={d.template} onChange={(e) => form.setData('template', e.target.value)}>
                                        <option value="">Aucun</option>
                                        {Object.entries(options.templates).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                    </SelectInput>
                                )}</Field>
                            </>
                        )}
                        <Field label="Type">{(id) => (
                            <SelectInput id={id} value={d.type_id} onChange={(e) => form.setData('type_id', e.target.value)}>
                                <option value="">Non précisé</option>
                                {options.types.map((t) => <option key={t.id} value={t.id}>{clean(t.label)}</option>)}
                            </SelectInput>
                        )}</Field>
                        <Field label="Projet concerné">{(id) => (
                            <SelectInput id={id} value={d.project_id} onChange={(e) => form.setData('project_id', e.target.value)}>
                                <option value="">Aucun</option>
                                {options.projects.map((p) => <option key={p.id} value={p.id}>{p.code}</option>)}
                            </SelectInput>
                        )}</Field>
                        <Field label="Priorité">{(id) => (
                            <SelectInput id={id} value={d.priority} onChange={(e) => form.setData('priority', e.target.value)}>
                                {Object.entries(options.priorities).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </SelectInput>
                        )}</Field>
                        <Field label="Confidentialité">{(id) => (
                            <SelectInput id={id} value={d.confidentiality} onChange={(e) => form.setData('confidentiality', e.target.value)}>
                                {Object.entries(options.confidentiality).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </SelectInput>
                        )}</Field>
                        <Field label="En réponse ou relance de">{(id) => (
                            <SelectInput id={id} value={d.related_id} onChange={(e) => form.setData('related_id', e.target.value)}>
                                <option value="">Aucun courrier</option>
                                {options.related.map((r) => <option key={r.id} value={r.id}>{r.number} · {clean(r.subject).slice(0, 50)}</option>)}
                            </SelectInput>
                        )}</Field>
                        <Field label="Dossier">{(id) => <TextInput id={id} value={d.folder} onChange={(e) => form.setData('folder', e.target.value)} />}</Field>
                    </div>
                    <fieldset className="grid gap-3 rounded-2xl bg-[#FFF1E5] p-4">
                        <legend className="px-1 text-sm font-bold text-[#9C5118]">Références associées</legend>
                        {Object.entries(options.refs).map(([k, label]) => (
                            <label key={k} className="grid gap-1 text-xs font-semibold text-[#5F6B7C] sm:grid-cols-[13rem_minmax(0,1fr)] sm:items-center">
                                {label}
                                <TextInput value={d.refs[k] ?? ''} onChange={(e) => form.setData('refs', { ...d.refs, [k]: e.target.value })} className="h-9 bg-white" />
                            </label>
                        ))}
                    </fieldset>
                    <Field label="Texte ou résumé" hint={d.direction !== 'entrant' ? 'laissé vide, le modèle choisi est repris' : undefined}>{(id) => (
                        <textarea id={id} rows={5} value={d.body} onChange={(e) => form.setData('body', e.target.value)} className="w-full rounded-xl border border-[#E8E7E3] bg-white px-3 py-2 text-sm" />
                    )}</Field>
                    {d.direction !== 'entrant' && <p className="rounded-xl bg-[#FDF3D8] px-3 py-2 text-xs text-[#7A5B00]">À l’enregistrement, le courrier entre dans le circuit de visa paramétré (sous-directeur puis directeur).</p>}
                    {d.direction === 'entrant' && <p className="rounded-xl bg-[#EAF5EE] px-3 py-2 text-xs text-[#1F6E4A]">Un numéro d’arrivée unique est attribué et l’accusé de réception est généré.</p>}
                    <p className="text-xs text-dgf-muted">Numérisation par scanner et OCR : non disponibles dans cette preuve de concept.</p>
                </div>
                <div className="sticky bottom-0 mt-auto flex justify-end gap-2 border-t border-[#EFE6DA] bg-[#FFFCF8] px-5 py-3">
                    <Btn type="button" variant="secondary" onClick={onClose}>Annuler</Btn>
                    <Btn busy={form.processing}>Enregistrer</Btn>
                </div>
            </form>
        </div>
    );
}

function Counter({ icon: Icon, label, value, tone, onClick }: { icon: typeof Mail; label: string; value: number; tone: 'ink' | 'orange' | 'alert' | 'green'; onClick: () => void }) {
    const s = {
        ink: 'from-[#F4F5F7] to-white ring-[#E3E6EB] [&_.chip]:bg-[#273142] [&_.chip]:text-white',
        orange: 'from-[#FFE7D1] to-[#FFF6EE] ring-[#F2D3B4] [&_.chip]:bg-[#E98735] [&_.chip]:text-[#273142]',
        alert: 'from-[#FDE3E0] to-[#FFF6F5] ring-[#F5C2BC] [&_.chip]:bg-[#B42318] [&_.chip]:text-white',
        green: 'from-[#DDF0E5] to-[#F3FAF6] ring-[#CFE6D9] [&_.chip]:bg-[#27865B] [&_.chip]:text-white',
    }[tone];
    return (
        <button type="button" onClick={onClick} className={cn('flex min-w-0 items-center gap-4 rounded-3xl bg-gradient-to-br p-4 text-left ring-1 transition hover:-translate-y-0.5', s)}>
            <span className="chip flex size-12 shrink-0 items-center justify-center rounded-2xl"><Icon className="size-6" /></span>
            <span className="min-w-0">
                <span className="dgf-num block font-serif text-3xl leading-none font-bold text-[#273142]"><CountUp value={value} /></span>
                <span className="mt-1 block text-sm font-semibold break-words text-[#3A4354]">{label}</span>
            </span>
        </button>
    );
}

function Volumes({ months }: { months: Dashboard['monthly'] }) {
    const max = Math.max(...months.map((m) => m.entrant + m.sortant + m.interne), 1);
    return (
        <div>
            <div className="flex h-36 items-end gap-2" role="img" aria-label="Courriers enregistrés par mois et par registre">
                {months.map((m) => {
                    const total = m.entrant + m.sortant + m.interne;
                    return (
                        <div key={m.period} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${m.entrant} arrivée(s), ${m.sortant} départ(s), ${m.interne} note(s)`}>
                            <span className="dgf-num text-[0.65rem] font-bold text-[#3A4354]">{total || ''}</span>
                            <span className="flex w-full max-w-9 flex-col-reverse overflow-hidden rounded-t-lg" style={{ height: `${(total / max) * 100}%` }}>
                                <span className="bg-[#E98735]" style={{ flex: m.entrant }} />
                                <span className="bg-[#27865B]" style={{ flex: m.sortant }} />
                                <span className="bg-[#273142]/70" style={{ flex: m.interne }} />
                            </span>
                        </div>
                    );
                })}
            </div>
            <div className="mt-1 flex gap-2 border-t border-[#E8E7E3] pt-1">
                {months.map((m) => <span key={m.period} className="min-w-0 flex-1 truncate text-center text-[0.62rem] text-dgf-muted">{MONTHS[Number(m.period.slice(5, 7)) - 1]}</span>)}
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-dgf-muted">
                <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#E98735]" />Arrivée</li>
                <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#27865B]" />Départ</li>
                <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#273142]/70" />Notes</li>
            </ul>
        </div>
    );
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
    return (
        <section className="min-w-0 rounded-3xl bg-[#FAF6F0] p-5 ring-1 ring-[#EFE6DA]">
            <h2 className="text-sm font-bold">{title}</h2>
            {hint && <p className="mb-3 text-xs text-dgf-muted">{hint}</p>}
            {children}
        </section>
    );
}

function Pick({ label, value, onChange, options }: { label: string; value?: string; onChange: (v: string | undefined) => void; options: Record<string, string> }) {
    return (
        <label className="min-w-0">
            <span className="sr-only">{label}</span>
            <SelectInput value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} className="h-10 min-w-0 bg-white">
                <option value="">{label} : tous</option>
                {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </SelectInput>
        </label>
    );
}

