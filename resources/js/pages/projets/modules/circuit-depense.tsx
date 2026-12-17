import { Btn, Field, SelectInput, TextInput } from '@/components/dgf/form';
import { Counter, ModulePage } from '@/components/dgf/module-page';
import { Empty } from '@/components/dgf/registre';
import { date, money, moneyShort } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import { Check, Clock, FileText, Hourglass, Plus, User, X } from 'lucide-react';
import { useState } from 'react';

type Step = { id: number; code: string; name: string; actor: string; target_days: number | null; documents: string | null };
type File = {
    reference: string;
    project: { id: number; code: string; title: string };
    object: string;
    amount: number;
    circuit: 'national' | 'ptf';
    status: 'en_cours' | 'paye' | 'rejete';
    paidOn: string | null;
    pending: { code: string; action: string; actor: string; target: number | null; elapsed: number; late: boolean } | null;
    canRecord: boolean;
    timeline: { code: string | null; date: string; outcome: string; note: string | null }[];
    totalDays: number;
    stages: Stage[];
};
/** One step of a file, as computed by ExpenditureCircuit::stages: who holds it, since when, for how long against the target. */
type Stage = {
    code: string;
    actor: string;
    action: string;
    documents: string | null;
    target: number | null;
    status: 'franchie' | 'differee' | 'rejetee' | 'en_cours' | 'a_venir';
    entry: string | null;
    exit: string | null;
    days: number | null;
};
const STAGE_LABEL: Record<Stage['status'], string> = {
    franchie: 'Franchie',
    differee: 'Visa différé',
    rejetee: 'Rejetée',
    en_cours: 'En cours',
    a_venir: 'À venir',
};
type Props = {
    files: File[];
    counters: { followed: number; late: number; paidThisMonth: number; averageDays: number | null };
    steps: { national: Step[]; ptf: Step[] };
    projects: { id: number; code: string; title: string }[];
    canOpen: boolean;
};

const CIRCUIT = { national: 'Circuit national', ptf: 'Circuit du bailleur' };

/** What each circuit covers, from table 5.2.2 of the report (01 § 7.1 and 7.2). */
const CIRCUIT_INFO = {
    national: {
        title: 'Circuit national',
        payer: 'Payé par l’État',
        when: 'Dépenses sur les ressources de l’État (budget national, contrepartie), payées par l’agent comptable du projet.',
        note: 'Visa différé : le coordonnateur lève les observations et renvoie le dossier au Contrôleur financier (étape 3a).',
    },
    ptf: {
        title: 'Circuit du bailleur',
        payer: 'Payé par le bailleur',
        when: 'Dépenses payées par le bailleur, sur le compte spécial du projet ou directement au prestataire.',
        note: 'Le bailleur paie, puis la DGF régularise en recettes : ordre de recettes, titre transmis à la PGDP, prise en charge par l’agent comptable.',
    },
} as const;
/** Target of a circuit: the sum of its steps' delays, the deferral branch (3a) aside; and the steps still without a delay. */
const targetOf = (list: Step[]) => {
    const main = list.filter((st) => st.code !== '3a');
    return { days: main.reduce((t, st) => t + (st.target_days ?? 0), 0), missing: main.filter((st) => st.target_days === null).map((st) => st.code) };
};
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Exécuter: expenditure files on the real circuit of the report, 12 steps in working days (01 § 7). */
export default function CircuitDepense({ files, counters, steps, projects, canOpen }: Props) {
    const [opening, setOpening] = useState(false);
    const nationalTarget = targetOf(steps.national).days;
    const averageNote = counters.averageDays === null ? 'aucun dossier payé' : `jours ouvrables en moyenne, cible du circuit national : ${nationalTarget} j`;

    return (
        <ModulePage
            module="financement"
            title="Circuit de la dépense"
            tab="Circuit de la dépense"
            meta="Chaque dossier de dépense suit un des deux circuits, étape par étape : qui le détient, depuis quand, et en combien de jours ouvrables"
            actions={
                canOpen && (
                    <Btn icon={Plus} onClick={() => setOpening(true)}>
                        Nouveau dossier
                    </Btn>
                )
            }
        >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Counter label="Dossiers suivis" value={counters.followed} note={plural(counters.followed, 'dossier', 'dossiers')} />
                <Counter
                    label="Hors délai"
                    value={counters.late}
                    tone={counters.late ? 'danger' : 'green'}
                    note={counters.late ? plural(counters.late, 'dossier bloqué', 'dossiers bloqués') : 'aucun dossier bloqué'}
                />
                <Counter label="Payés ce mois" value={counters.paidThisMonth} tone="green" />
                <Counter
                    label="Délai moyen"
                    value={counters.averageDays === null ? 'Non calculable' : `${counters.averageDays} j`}
                    note={averageNote}
                />
            </div>
            {opening && <OpenFile projects={projects} onClose={() => setOpening(false)} />}
            <CircuitGuide steps={steps} />
            {files.length === 0 ? (
                <Empty>Aucun dossier de dépense suivi dans votre périmètre.</Empty>
            ) : (
                <div className="grid min-w-0 items-start gap-6 min-[1600px]:grid-cols-2">
                    {(['national', 'ptf'] as const).map((circuit) => {
                        const list = files.filter((f) => f.circuit === circuit);
                        return (
                            <section key={circuit} aria-labelledby={`files-${circuit}`} className="grid min-w-0 gap-3">
                                <h2 id={`files-${circuit}`} className="dgf-eyebrow">
                                    {circuit === 'national' ? 'Dossiers du circuit national, payés par l’État' : 'Dossiers du circuit du bailleur, payés par le bailleur'}
                                    <span className="text-dgf-muted text-sm font-semibold">({list.length})</span>
                                </h2>
                                {list.length === 0 ? (
                                    <Empty>Aucun dossier sur ce circuit.</Empty>
                                ) : (
                                    list.map((f) => <FileCard key={`${f.project.id}-${f.reference}`} file={f} canAct={f.canRecord} />)
                                )}
                            </section>
                        );
                    })}
                </div>
            )}
        </ModulePage>
    );
}

function FileCard({ file: f, canAct }: { file: File; canAct: boolean }) {
    const form = useForm({
        project_id: f.project.id,
        reference: f.reference,
        date: new Date().toISOString().slice(0, 10),
        outcome: 'franchie',
        note: '',
    });
    const canDefer = f.pending && ['3', '4'].includes(f.pending.code);

    return (
        <section className={cn('dgf-panel min-w-0 overflow-hidden p-5', f.pending?.late && 'ring-dgf-danger/40 ring-1')}>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-dgf-ink text-sm font-semibold break-words">
                        {f.reference} · {f.object}
                    </p>
                    <p className="text-dgf-muted text-xs">
                        <Link href={`/projets/${f.project.id}`} className="dgf-link">
                            {f.project.code}
                        </Link>{' '}
                        · {CIRCUIT[f.circuit]} ·{' '}
                        <span className="dgf-num" title={money(f.amount)}>
                            {moneyShort(f.amount)} FCFA
                        </span>
                    </p>
                </div>
                {f.status === 'paye' && (
                    <span className="bg-dgf-green-soft text-dgf-green-ink rounded-full px-2.5 py-0.5 text-xs font-bold">
                        Payé le {date(f.paidOn)}
                    </span>
                )}
                {f.status === 'rejete' && (
                    <span className="bg-dgf-danger-soft text-dgf-danger rounded-full px-2.5 py-0.5 text-xs font-bold">Rejeté</span>
                )}
                {f.pending && (
                    <span
                        className={cn(
                            'rounded-full px-2.5 py-0.5 text-xs font-bold',
                            f.pending.late ? 'bg-dgf-danger-soft text-dgf-danger' : 'bg-dgf-orange-soft text-dgf-orange-ink',
                        )}
                    >
                        {f.pending.late
                            ? `Hors délai +${f.pending.elapsed - (f.pending.target ?? 0)} j`
                            : f.pending.target === null
                              ? `${f.pending.elapsed} j · délai en attente de validation DSEPPP`
                              : `${f.pending.elapsed} j / ${f.pending.target} j`}
                    </span>
                )}
            </div>
            <Stepper file={f} />
            {canAct && f.pending && (
                <form
                    className="border-dgf-rule mt-4 grid min-w-0 gap-2 border-t pt-3 sm:grid-cols-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post('/projets/financement/dossiers/etape', { preserveScroll: true, onSuccess: () => form.reset('note') });
                    }}
                >
                    <Field label="Date réelle" error={form.errors.date}>
                        {(id) => (
                            <TextInput
                                id={id}
                                type="date"
                                value={form.data.date}
                                max={new Date().toISOString().slice(0, 10)}
                                onChange={(e) => form.setData('date', e.target.value)}
                            />
                        )}
                    </Field>
                    <Field label="Décision" error={form.errors.outcome}>
                        {(id) => (
                            <SelectInput id={id} value={form.data.outcome} onChange={(e) => form.setData('outcome', e.target.value)}>
                                <option value="franchie">Étape franchie</option>
                                {canDefer && <option value="differee">Différée</option>}
                                {canDefer && <option value="rejetee">Rejetée</option>}
                            </SelectInput>
                        )}
                    </Field>
                    <Field label={form.data.outcome === 'franchie' ? 'Observation' : 'Motif (obligatoire)'} error={form.errors.note}>
                        {(id) => <TextInput id={id} value={form.data.note} onChange={(e) => form.setData('note', e.target.value)} />}
                    </Field>
                    <Btn type="submit" busy={form.processing}>
                        {form.data.outcome === 'franchie' ? `Valider l’étape ${f.pending.code}` : 'Enregistrer la décision'}
                    </Btn>
                </form>
            )}
            {!canAct && f.pending && (
                <p className="text-dgf-muted mt-3 text-xs">
                    Étape en cours chez <b className="text-dgf-ink">{f.pending.actor}</b>, seul habilité à enregistrer son passage.
                </p>
            )}
        </section>
    );
}

function OpenFile({ projects, onClose }: { projects: Props['projects']; onClose: () => void }) {
    const form = useForm({
        project_id: String(projects[0]?.id ?? ''),
        reference: '',
        object: '',
        amount_xof: '',
        circuit: 'national',
        date: new Date().toISOString().slice(0, 10),
    });
    return (
        <form
            className="dgf-panel grid gap-3 p-5 md:grid-cols-3"
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/projets/financement/dossiers', { preserveScroll: true, onSuccess: onClose });
            }}
        >
            <Field label="Projet" error={form.errors.project_id}>
                {(id) => (
                    <SelectInput id={id} value={form.data.project_id} onChange={(e) => form.setData('project_id', e.target.value)}>
                        {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.code} · {p.title}
                            </option>
                        ))}
                    </SelectInput>
                )}
            </Field>
            <Field label="Référence" error={form.errors.reference}>
                {(id) => <TextInput id={id} value={form.data.reference} onChange={(e) => form.setData('reference', e.target.value)} />}
            </Field>
            <Field label="Objet" error={form.errors.object}>
                {(id) => <TextInput id={id} value={form.data.object} onChange={(e) => form.setData('object', e.target.value)} />}
            </Field>
            <Field label="Montant (FCFA)" error={form.errors.amount_xof}>
                {(id) => (
                    <TextInput
                        id={id}
                        inputMode="numeric"
                        value={form.data.amount_xof}
                        onChange={(e) => form.setData('amount_xof', e.target.value)}
                    />
                )}
            </Field>
            <Field label="Date d’ouverture" error={form.errors.date}>
                {(id) => <TextInput id={id} type="date" value={form.data.date} onChange={(e) => form.setData('date', e.target.value)} />}
            </Field>
            <fieldset className="grid gap-2 md:col-span-3 md:grid-cols-2">
                <legend className="text-dgf-muted mb-1.5 text-xs font-semibold">Circuit de paiement</legend>
                {(['national', 'ptf'] as const).map((c) => (
                    <label
                        key={c}
                        className={cn(
                            'flex cursor-pointer gap-3 rounded-2xl border p-3 text-sm',
                            form.data.circuit === c
                                ? 'border-dgf-orange bg-dgf-orange-wash ring-dgf-orange ring-1'
                                : 'border-dgf-line hover:border-dgf-orange/60',
                        )}
                    >
                        <input
                            type="radio"
                            name="circuit"
                            value={c}
                            checked={form.data.circuit === c}
                            onChange={() => form.setData('circuit', c)}
                            className="mt-1"
                        />
                        <span>
                            <b className="text-dgf-ink block">{CIRCUIT_INFO[c].title}</b>
                            <span className="text-dgf-muted block text-xs">{CIRCUIT_INFO[c].when}</span>
                        </span>
                    </label>
                ))}
                {form.errors.circuit && <p className="text-dgf-danger text-xs">{form.errors.circuit}</p>}
            </fieldset>
            <div className="flex justify-end gap-2 md:col-span-3">
                <Btn variant="secondary" type="button" onClick={onClose}>
                    Annuler
                </Btn>
                <Btn type="submit" busy={form.processing}>
                    Ouvrir le dossier
                </Btn>
            </div>
        </form>
    );
}

/** The two circuits, step by step, each on one line: who acts, what they do, in how many working days. */
function CircuitGuide({ steps }: { steps: Props['steps'] }) {
    return (
        <section className="dgf-panel">
            <header className="border-b border-[#EFEEEA] px-6 py-4 dark:border-white/10">
                <h2 className="dgf-eyebrow">Les deux circuits de paiement</h2>
                <p className="text-dgf-muted mt-1 text-sm">Un dossier suit un seul circuit, choisi à son ouverture selon qui paie. Délais en jours ouvrables, réglés dans l’administration.</p>
            </header>
            <div className="grid min-w-0 gap-6 px-6 py-5 min-[1600px]:grid-cols-2 min-[1600px]:gap-10">
                {(['national', 'ptf'] as const).map((c) => {
                    const main = steps[c].filter((st) => st.code !== '3a');
                    const target = targetOf(steps[c]);
                    return (
                        <div key={c} className="min-w-0">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                                <p className="text-dgf-ink font-bold">
                                    {CIRCUIT_INFO[c].title} <span className={cn('ml-1 text-xs font-semibold', c === 'national' ? 'text-[#9C5118]' : 'text-[#1F6E4A]')}>{CIRCUIT_INFO[c].payer}</span>
                                </p>
                                <p className="text-dgf-muted text-xs">
                                    Cible : <b className="text-dgf-ink">{target.days} j ouvrables</b>
                                    {target.missing.length > 0 && ` · délai à fixer pour l’étape ${target.missing.join(', ')} (aucune alerte en attendant)`}
                                </p>
                            </div>
                            <p className="text-dgf-muted mt-0.5 text-xs">{CIRCUIT_INFO[c].when}</p>
                            <ol className="mt-3 grid min-w-0" style={{ gridTemplateColumns: `repeat(${main.length}, minmax(0, 1fr))` }} aria-label={CIRCUIT_INFO[c].title}>
                                {main.map((st, i) => (
                                    <li key={st.code} className="relative min-w-0 px-1 text-center" title={st.documents ? `Pièces : ${st.documents}` : undefined}>
                                        {i < main.length - 1 && <span aria-hidden className="absolute top-[13px] left-1/2 h-0.5 w-full bg-[#DFE2E7] dark:bg-white/15" />}
                                        <span className={cn('relative mx-auto flex size-7 items-center justify-center rounded-full text-xs font-bold text-white', c === 'national' ? 'bg-[#E98735] text-[#273142]' : 'bg-[#27865B]')}>{st.code}</span>
                                        <span className="text-dgf-ink mt-1.5 block text-[0.75rem] leading-tight font-semibold break-words">{st.actor}</span>
                                        <span className="text-dgf-muted mt-0.5 line-clamp-3 block text-[0.7rem] leading-tight">{st.name}</span>
                                        <span className={cn('mt-1 block text-[0.7rem] font-semibold', st.target_days ? 'text-dgf-ink' : 'text-[#9C5118]')}>{st.target_days ? `${st.target_days} j` : 'délai à fixer'}</span>
                                    </li>
                                ))}
                            </ol>
                            <p className="text-dgf-muted mt-2 text-xs">{CIRCUIT_INFO[c].note}</p>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

/**
 * The file's circuit as a stepper: every step names its actor and what it does, its state and its time against the target.
 * Selecting a step shows what is expected there (action, documents, dates); the step in progress is selected first.
 */
function Stepper({ file: f }: { file: File }) {
    const current = f.stages.findIndex((st) => st.status === 'en_cours');
    const [selected, setSelected] = useState(current >= 0 ? current : f.stages.length - 1);
    const st = f.stages[selected];
    const passed = f.stages.filter((x) => x.status === 'franchie').length;
    const over = (x: Stage) => x.target !== null && x.days !== null && x.days > x.target;

    return (
        <div className="mt-4 min-w-0">
            <div className="mb-2 flex items-center justify-between text-xs">
                <span className="text-dgf-muted font-semibold">
                    {passed} étape{passed > 1 ? 's' : ''} franchie{passed > 1 ? 's' : ''} sur {f.stages.length} · {f.totalDays} j ouvrables depuis
                    l’ouverture
                </span>
            </div>
            <ol className="grid w-full min-w-0 pb-1" style={{ gridTemplateColumns: `repeat(${f.stages.length}, minmax(0, 1fr))` }} aria-label={`Étapes du dossier ${f.reference}`}>
                {f.stages.map((x, i) => {
                    const late = x.status === 'en_cours' && over(x);
                    const tone =
                        x.status === 'franchie'
                            ? 'bg-[#27865B] text-white border-[#27865B]'
                            : x.status === 'en_cours'
                              ? late
                                  ? 'bg-[#B42318] text-white border-[#B42318]'
                                  : 'bg-[#E98735] text-[#273142] border-[#E98735]'
                              : x.status === 'a_venir'
                                ? 'bg-white text-dgf-muted border-[#D6D3CC] dark:bg-transparent'
                                : 'bg-[#FDECEA] text-[#B42318] border-[#B42318]';
                    return (
                        <li key={x.code} className="relative min-w-0">
                            {/* connector to the next step: green once this step is passed */}
                            {i < f.stages.length - 1 && (
                                <span
                                    aria-hidden
                                    className={cn(
                                        'absolute top-[15px] left-1/2 h-0.5 w-full',
                                        x.status === 'franchie' ? 'bg-[#27865B]' : 'bg-[#E3E1DC] dark:bg-white/15',
                                    )}
                                />
                            )}
                            <button
                                type="button"
                                onClick={() => setSelected(i)}
                                aria-pressed={selected === i}
                                aria-label={`Étape ${x.code}, ${x.actor} : ${STAGE_LABEL[x.status]}`}
                                className={cn(
                                    'relative flex w-full flex-col items-center gap-1 rounded-[5px] px-1 pt-0 pb-2 text-center transition-colors',
                                    selected === i ? 'bg-[#F3F5F3] ring-1 ring-[#DFE2E7] dark:bg-white/5 dark:ring-white/10' : 'hover:bg-[#F7F8F7] dark:hover:bg-white/5',
                                )}
                            >
                                <span className={cn('flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold', tone)}>
                                    {x.status === 'franchie' ? (
                                        <Check className="size-4" />
                                    ) : x.status === 'rejetee' ? (
                                        <X className="size-4" />
                                    ) : (
                                        x.code
                                    )}
                                </span>
                                <span className="text-dgf-ink text-[0.72rem] leading-tight font-semibold break-words">{x.actor}</span>
                                <span className="text-dgf-muted line-clamp-2 text-[0.68rem] leading-tight">{x.action}</span>
                                <span
                                    className={cn(
                                        'text-[0.68rem] font-semibold',
                                        late ? 'text-dgf-danger' : x.status === 'a_venir' ? 'text-dgf-muted' : 'text-dgf-ink',
                                    )}
                                >
                                    {x.days !== null
                                        ? `${x.days} j${x.target ? ` / ${x.target} j` : ''}`
                                        : x.target
                                          ? `cible ${x.target} j`
                                          : 'délai à fixer'}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ol>
            {st && (
                <div className="mt-2 grid min-w-0 gap-3 rounded-[5px] border border-[#DFE2E7] bg-[#F7F8F7] p-4 text-sm md:grid-cols-[minmax(0,1fr)_22rem] dark:border-white/10 dark:bg-white/5">
                    <div className="min-w-0">
                        <p className="text-dgf-orange-ink text-xs font-bold">
                            Étape {st.code}
                            {st.code === '3a' && ' (visa différé)'} · {STAGE_LABEL[st.status]}
                        </p>
                        <p className="text-dgf-ink mt-1 flex items-center gap-1.5 font-semibold">
                            <User className="size-4 shrink-0" aria-hidden /> {st.actor}
                        </p>
                        <p className="mt-1">{st.action}</p>
                        {st.documents && (
                            <p className="text-dgf-muted mt-2 flex gap-1.5 text-xs">
                                <FileText className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                                <span>
                                    <b className="text-dgf-ink">Pièces attendues :</b> {st.documents}
                                </span>
                            </p>
                        )}
                    </div>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                        <div>
                            <dt className="text-dgf-muted">Entrée à l’étape</dt>
                            <dd className="text-dgf-ink font-semibold">{st.entry ? date(st.entry) : 'Pas encore'}</dd>
                        </div>
                        <div>
                            <dt className="text-dgf-muted">Sortie</dt>
                            <dd className="text-dgf-ink font-semibold">{st.exit ? date(st.exit) : st.status === 'en_cours' ? 'En attente' : '—'}</dd>
                        </div>
                        <div>
                            <dt className="text-dgf-muted flex items-center gap-1">
                                <Clock className="size-3" aria-hidden /> Temps passé
                            </dt>
                            <dd className={cn('font-semibold', over(st) ? 'text-dgf-danger' : 'text-dgf-ink')}>
                                {st.days === null ? '—' : `${st.days} j ouvrables`}
                                {over(st) && ` (+${(st.days ?? 0) - (st.target ?? 0)} j)`}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-dgf-muted flex items-center gap-1">
                                <Hourglass className="size-3" aria-hidden /> Délai cible
                            </dt>
                            <dd className="text-dgf-ink font-semibold">{st.target ? `${st.target} j ouvrables` : 'À fixer par la DSEPPP'}</dd>
                        </div>
                    </dl>
                </div>
            )}
        </div>
    );
}
