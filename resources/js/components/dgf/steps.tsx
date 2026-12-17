import { Btn, SelectInput, TextInput } from '@/components/dgf/form';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { AlertTriangle, CalendarClock, Check, CheckCircle2, ChevronDown, CircleDashed, Clock, FileCheck2, Lock, MinusCircle, Paperclip, Pencil, Send } from 'lucide-react';
import { useState } from 'react';

export type StepRowData = {
    id: number;
    phase: number;
    label: string;
    actor: string | null;
    actorLabel: string | null;
    responsible: string | null;
    dueOn: string | null;
    doneOn: string | null;
    status: string;
    remindedAt: string | null;
    reminders: number;
    state: 'retard' | 'proche' | 'a_venir' | 'sans' | 'fait';
    days: number | null;
    /** the signed-in account is the actor of the activity (or the DSEPPP in its place) and may declare it done */
    canAct?: boolean;
    /** the step is already validated or past: it can no longer be modified (owner request of 01/12/2026) */
    locked?: boolean;
    /** a later step, closed until the project reaches it */
    gated?: boolean;
    proof?: { id: number; title: string; versionId: number | null } | null;
    project?: { id: number; code: string; title: string };
};

export type StepOptions = { actors: Record<string, string>; statuses: Record<string, string>; canUpdate: boolean; canRemind: boolean };

/** Deadline chip: the words carry the state, the colour only repeats it. */
export function DueChip({ step }: { step: StepRowData }) {
    const base = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap';
    switch (step.state) {
        case 'retard':
            return (
                <span className={cn(base, 'bg-dgf-danger-soft text-dgf-danger')}>
                    <AlertTriangle className="size-3.5" aria-hidden />
                    En retard de {Math.abs(step.days ?? 0)} j
                </span>
            );
        case 'proche':
            return (
                <span className={cn(base, 'bg-dgf-warn-soft text-dgf-warn')}>
                    <Clock className="size-3.5" aria-hidden />
                    {step.days === 0 ? 'Échéance aujourd’hui' : `Dans ${step.days} j`}
                </span>
            );
        case 'a_venir':
            return (
                <span className={cn(base, 'text-dgf-muted bg-[#F1EFEA] dark:bg-white/10')}>
                    <CalendarClock className="size-3.5" aria-hidden />
                    Le {date(step.dueOn)}
                </span>
            );
        case 'fait':
            return (
                <span className={cn(base, 'bg-dgf-green-soft text-dgf-green-ink dark:bg-[#27865B]/20')}>
                    <Check className="size-3.5" aria-hidden />
                    {step.status === 'non_applicable' ? 'Non applicable' : step.doneOn ? `Réalisée le ${date(step.doneOn)}` : 'Réalisée'}
                </span>
            );
        default:
            return <span className={cn(base, 'text-dgf-muted border-dgf-stone border border-dashed')}>Sans échéance</span>;
    }
}

const STATUS_ICON = { fait: CheckCircle2, non_applicable: MinusCircle, en_cours: Clock, a_faire: CircleDashed } as const;

/** One activity of a step: what, who, when, and the two actions (update, remind). */
export function StepRow({ step, options, showProject = false }: { step: StepRowData; options: StepOptions; showProject?: boolean }) {
    const [editing, setEditing] = useState(false);
    const [declaring, setDeclaring] = useState(false);
    const [busy, setBusy] = useState(false);
    const locked = step.locked === true || step.gated === true;
    const Icon = STATUS_ICON[step.status as keyof typeof STATUS_ICON] ?? CircleDashed;
    const remind = () => router.post(`/etapes/${step.id}/relance`, {}, { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) });

    return (
        <li
            className={cn(
                'rounded-2xl border px-4 py-3 transition-colors',
                step.gated && 'opacity-60',
                step.state === 'retard'
                    ? 'border-[#F5B4AE] bg-[#FFF8F7] dark:border-[#B42318]/50 dark:bg-[#B42318]/10'
                    : step.state === 'proche'
                      ? 'border-[#F6D2A8] bg-[#FFFBF5] dark:border-[#E98735]/40 dark:bg-[#E98735]/10'
                      : 'border-[#EEEDEA] bg-white dark:border-white/10 dark:bg-white/[0.03]',
            )}
        >
            <div className="grid items-center gap-x-4 gap-y-2 md:grid-cols-[minmax(0,1fr)_auto_auto]">
                <div className="flex min-w-0 items-start gap-3">
                    <Icon
                        aria-label={options.statuses[step.status]}
                        className={cn(
                            'mt-0.5 size-5 shrink-0',
                            step.status === 'fait' ? 'text-dgf-green' : step.status === 'en_cours' ? 'text-dgf-orange-ink' : 'text-dgf-stone',
                        )}
                    />
                    <div className="min-w-0">
                        {showProject && step.project && (
                            <Link href={`/projets/${step.project.id}#etapes`} className="text-dgf-muted hover:text-dgf-orange-ink block truncate text-xs">
                                <span className="font-mono">{step.project.code}</span> {step.project.title}
                            </Link>
                        )}
                        <p className="text-dgf-ink font-semibold">{step.label}</p>
                        <p className="text-dgf-muted mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            <span
                                className={cn(
                                    'rounded-md px-1.5 py-0.5 font-semibold',
                                    step.actor && ['dgf', 'dseppp'].includes(step.actor)
                                        ? 'bg-[#EEF0F3] text-[#4A5363] dark:bg-white/10 dark:text-[#C9CED6]'
                                        : 'bg-dgf-orange-wash text-dgf-orange-ink',
                                )}
                            >
                                {step.actorLabel ?? 'Acteur à désigner'}
                            </span>
                            {step.responsible && <span>{step.responsible}</span>}
                            {step.proof?.versionId && (
                                <a href={`/versions/${step.proof.versionId}/fichier`} className="dgf-link inline-flex items-center gap-1 font-semibold">
                                    <Paperclip className="size-3.5" aria-hidden /> Justificatif
                                </a>
                            )}
                        </p>
                    </div>
                </div>
                <div className="flex flex-col items-start gap-1 md:items-end">
                    <DueChip step={step} />
                    {step.reminders > 0 && step.remindedAt && (
                        <span className="text-dgf-muted text-[0.7rem]">
                            {step.reminders} relance{step.reminders > 1 ? 's' : ''}, dernière le {date(step.remindedAt)}
                        </span>
                    )}
                </div>
                <div className="flex gap-1.5">
                    {locked ? (
                        <span className="text-dgf-muted inline-flex items-center gap-1.5 text-xs font-semibold" title={step.gated ? 'Cette étape s’ouvre quand la précédente est validée' : 'Étape déjà validée ou passée : plus de modification possible'}>
                            <Lock className="size-3.5" aria-hidden /> {step.gated ? 'Étape à venir' : 'Étape verrouillée'}
                        </span>
                    ) : (
                        <>
                            {step.canAct && (
                                <Btn variant="primary" icon={FileCheck2} onClick={() => setDeclaring((v) => !v)} aria-expanded={declaring} className="h-9 px-3">
                                    {declaring ? 'Fermer' : 'Déclarer réalisée'}
                                </Btn>
                            )}
                            {options.canRemind && step.state !== 'fait' && (
                                <Btn
                                    variant={step.state === 'retard' || step.state === 'proche' ? 'primary' : 'secondary'}
                                    icon={Send}
                                    busy={busy}
                                    onClick={remind}
                                    className="h-9 px-3"
                                >
                                    Relancer
                                </Btn>
                            )}
                            {options.canUpdate && (
                                <Btn variant="ghost" icon={Pencil} onClick={() => setEditing((v) => !v)} aria-expanded={editing} className="h-9 px-3">
                                    {editing ? 'Fermer' : 'Mettre à jour'}
                                </Btn>
                            )}
                        </>
                    )}
                </div>
            </div>
            {declaring && !locked && <DeclareForm step={step} onDone={() => setDeclaring(false)} />}
            {editing && !locked && <StepForm step={step} options={options} onDone={() => setEditing(false)} />}
        </li>
    );
}

function StepForm({ step, options, onDone }: { step: StepRowData; options: StepOptions; onDone: () => void }) {
    const errors = usePage<SharedData>().props.errors ?? {};
    const [values, setValues] = useState({
        actor: step.actor ?? '',
        responsible: step.responsible ?? '',
        due_on: step.dueOn ?? '',
        not_applicable: step.status === 'non_applicable',
    });
    const set = (key: 'actor' | 'responsible' | 'due_on') => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value }));
    const id = (k: string) => `step-${step.id}-${k}`;

    return (
        <form
            className="border-dgf-rule mt-3 grid gap-3 border-t pt-3 text-sm md:grid-cols-[10rem_11rem_minmax(0,1fr)_9.5rem_auto] md:items-end"
            onSubmit={(e) => {
                e.preventDefault();
                router.post(
                    `/etapes/${step.id}`,
                    { ...values, actor: values.actor || null, due_on: values.due_on || null },
                    { preserveScroll: true, onSuccess: onDone },
                );
            }}
        >
            <label className="flex items-center gap-2 pb-2.5" htmlFor={id('na')}>
                <input id={id('na')} type="checkbox" checked={values.not_applicable} onChange={(e) => setValues((v) => ({ ...v, not_applicable: e.target.checked }))} />
                <span className="text-dgf-muted text-xs">Non applicable au projet</span>
            </label>
            <label className="grid gap-1" htmlFor={id('actor')}>
                <span className="text-dgf-muted text-xs">Acteur en charge</span>
                <SelectInput id={id('actor')} value={values.actor} onChange={set('actor')}>
                    <option value="">À désigner</option>
                    {Object.entries(options.actors).map(([k, v]) => (
                        <option key={k} value={k}>
                            {v}
                        </option>
                    ))}
                </SelectInput>
            </label>
            <label className="grid gap-1" htmlFor={id('responsible')}>
                <span className="text-dgf-muted text-xs">Responsable (fonction ou nom)</span>
                <TextInput id={id('responsible')} value={values.responsible} onChange={set('responsible')} maxLength={255} />
            </label>
            <label className="grid gap-1" htmlFor={id('due')}>
                <span className="text-dgf-muted text-xs">Échéance</span>
                <TextInput id={id('due')} type="date" value={values.due_on} onChange={set('due_on')} />
            </label>
            <Btn type="submit">Enregistrer</Btn>
            {Object.keys(errors).length > 0 && <p className="text-dgf-danger text-xs md:col-span-5">{Object.values(errors).join(' ')}</p>}
        </form>
    );
}

/** Declaration by the actor: the completion date and the supporting document, both mandatory (Q40). */
function DeclareForm({ step, onDone }: { step: StepRowData; onDone: () => void }) {
    const today = new Date().toISOString().slice(0, 10);
    const form = useForm<{ done_on: string; file: File | null }>({ done_on: today, file: null });
    const id = (k: string) => `declare-${step.id}-${k}`;
    return (
        <form
            className="border-dgf-rule mt-3 grid gap-3 border-t pt-3 text-sm md:grid-cols-[10rem_minmax(0,1fr)_auto] md:items-end"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(`/etapes/${step.id}/realisation`, { preserveScroll: true, forceFormData: true, onSuccess: onDone });
            }}
        >
            <label className="grid gap-1" htmlFor={id('done')}>
                <span className="text-dgf-muted text-xs">Réalisée le</span>
                <TextInput id={id('done')} type="date" max={today} required value={form.data.done_on} onChange={(e) => form.setData('done_on', e.target.value)} />
            </label>
            <label className="grid gap-1" htmlFor={id('file')}>
                <span className="text-dgf-muted text-xs">Justificatif (PDF, Word, Excel ou image, 20 Mo maximum)</span>
                <input
                    id={id('file')}
                    type="file"
                    required
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                    onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)}
                    className="text-dgf-ink file:bg-dgf-orange-wash file:text-dgf-orange-ink rounded-[5px] border border-[#E3E1DC] bg-white p-1.5 text-xs file:mr-3 file:rounded-[4px] file:border-0 file:px-3 file:py-1.5 file:font-semibold dark:bg-white/5"
                />
            </label>
            <Btn type="submit" icon={FileCheck2} busy={form.processing}>
                Déclarer réalisée
            </Btn>
            {Object.keys(form.errors).length > 0 && <p className="text-dgf-danger text-xs md:col-span-3">{Object.values(form.errors).join(' ')}</p>}
            <p className="text-dgf-muted text-xs md:col-span-3">Le justificatif est classé dans la GED du projet ; le chargé de suivi est prévenu et le statut du projet suit.</p>
        </form>
    );
}

/** One-shot confirmation sent back by an action (e.g. who a reminder reached). */
export function FlashSuccess() {
    const message = usePage<SharedData & { flash?: { success?: string | null } }>().props.flash?.success;
    if (!message) return null;
    return (
        <p role="status" className="bg-dgf-green-soft text-dgf-green-ink flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold dark:bg-[#27865B]/20">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden />
            {message}
        </p>
    );
}

/**
 * The seven steps of one project as a vertical track: a numbered node per step (green once every activity is done,
 * orange for the current step), its progress, and its activities. The current step and any step with a delay open.
 */
export function StepTracker({ steps, phases, current, options }: { steps: StepRowData[]; phases: { key: string; label: string; objective?: string }[]; current: number; options: StepOptions }) {
    const groups = phases.map((p, i) => {
        const items = steps.filter((s) => s.phase === i);
        return { ...p, index: i, items, done: items.filter((s) => s.state === 'fait').length, late: items.filter((s) => s.state === 'retard').length, soon: items.filter((s) => s.state === 'proche').length };
    });
    const [open, setOpen] = useState<number[]>(groups.filter((g) => g.index === current || g.late > 0 || g.soon > 0).map((g) => g.index));
    const toggle = (i: number) => setOpen((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]));

    return (
        <ol className="relative grid gap-3">
            {groups.map((g) => {
                const complete = g.items.length > 0 && g.done === g.items.length;
                const isCurrent = g.index === current;
                const gated = current >= 0 && g.index > current;
                const expanded = !gated && open.includes(g.index);
                return (
                    <li key={g.key} className={cn('relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-3', gated && 'opacity-55')}>
                        {/* rail between nodes */}
                        {g.index < groups.length - 1 && (
                            <span
                                aria-hidden
                                className={cn('absolute top-11 bottom-[-0.75rem] left-[1.33rem] w-0.5', complete ? 'bg-[#27865B]/40' : 'bg-[#E8E7E3] dark:bg-white/10')}
                            />
                        )}
                        <span
                            aria-hidden
                            className={cn(
                                'relative z-10 flex size-11 items-center justify-center rounded-full text-sm font-bold',
                                complete
                                    ? 'bg-[#27865B] text-white'
                                    : isCurrent
                                      ? 'bg-[#E98735] text-[#273142] shadow-[0_0_0_6px_rgba(233,135,53,0.18)]'
                                      : 'text-dgf-muted bg-[#F1EFEA] dark:bg-white/10',
                            )}
                        >
                            {complete ? <Check className="size-5" /> : g.index + 1}
                        </span>
                        <section className={cn('dgf-panel min-w-0 overflow-hidden', isCurrent && 'ring-2 ring-[#E98735]/60')}>
                            <button
                                type="button"
                                onClick={() => !gated && toggle(g.index)}
                                aria-expanded={expanded}
                                aria-disabled={gated}
                                disabled={gated}
                                title={gated ? 'Cette étape s’ouvre quand la précédente est validée' : undefined}
                                className="hover:bg-dgf-orange-wash/50 flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 text-left disabled:cursor-default disabled:hover:bg-transparent"
                            >
                                <span className="min-w-0 flex-1">
                                    <span className="text-dgf-ink block font-semibold">
                                        {g.label}
                                        {isCurrent && <span className="bg-dgf-orange-wash text-dgf-orange-ink ml-2 rounded-full px-2 py-0.5 text-[0.7rem]">Étape en cours</span>}
                                    </span>
                                    {g.objective && <span className="text-dgf-muted block text-xs">{g.objective}</span>}
                                </span>
                                {g.late > 0 && (
                                    <span className="bg-dgf-danger-soft text-dgf-danger rounded-full px-2.5 py-1 text-xs font-semibold">
                                        {g.late} en retard
                                    </span>
                                )}
                                {g.soon > 0 && (
                                    <span className="bg-dgf-warn-soft text-dgf-warn rounded-full px-2.5 py-1 text-xs font-semibold">{g.soon} à échéance proche</span>
                                )}
                                <span className="flex w-36 items-center gap-2">
                                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-white/10">
                                        <span
                                            className={cn('block h-full rounded-full', complete ? 'bg-[#27865B]' : 'bg-[#E98735]')}
                                            style={{ width: `${g.items.length ? (g.done / g.items.length) * 100 : 0}%` }}
                                        />
                                    </span>
                                    <span className="dgf-num text-dgf-muted text-xs font-semibold">
                                        {g.done}/{g.items.length}
                                    </span>
                                </span>
                                <ChevronDown className={cn('text-dgf-muted size-4 transition-transform', expanded && 'rotate-180')} aria-hidden />
                            </button>
                            {expanded && (
                                <ul className="grid gap-2 border-t border-[#F1EFEA] p-4 dark:border-white/10">
                                    {g.items.map((s) => (
                                        <StepRow key={s.id} step={s} options={options} />
                                    ))}
                                </ul>
                            )}
                        </section>
                    </li>
                );
            })}
        </ol>
    );
}
