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

const CIRCUIT = { national: 'Circuit national', ptf: 'Circuit PTF' };

/** What each circuit covers, from table 5.2.2 of the report (01 § 7.1 and 7.2). */
const CIRCUIT_INFO = {
    national: {
        title: 'Circuit national',
        when: 'Pour les dépenses payées sur les ressources de l’État (budget national, contrepartie) par l’agent comptable du projet.',
        how: 'Le mandat part du responsable du programme, le coordonnateur certifie le service fait, le Contrôleur financier vise, diffère ou rejette, puis l’agent comptable prend en charge et paie. En cas de visa différé, le coordonnateur lève les observations et renvoie le dossier au Contrôleur financier.',
        total: 'Délais cumulés : 20 jours ouvrables hors visa différé.',
    },
    ptf: {
        title: 'Circuit PTF (compte spécial ou paiement direct)',
        when: 'Pour les dépenses payées par le bailleur, sur le compte spécial du projet ou directement au prestataire.',
        how: 'Le coordonnateur transmet le dossier au ministère technique, qui saisit la DGF ; la DGF contrôle la demande et l’envoie au bailleur, qui paie et adresse un avis de décaissement ; la DGF émet l’ordre puis le titre de recettes, et l’agent comptable du projet régularise.',
        total: 'Les délais des étapes 5, 7, 9, 10 et 12 restent à fixer par la DSEPPP : aucune alerte n’est levée sur ces étapes en attendant.',
    },
} as const;
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Exécuter: expenditure files on the real circuit of the report, 12 steps in working days (01 § 7). */
export default function CircuitDepense({ files, counters, steps, projects, canOpen }: Props) {
    const [opening, setOpening] = useState(false);
    const averageNote = counters.averageDays === null ? 'aucun dossier payé' : `${counters.averageDays} j ouvrables en moyenne (cible 20 j)`;

    return (
        <ModulePage
            module="financement"
            title="Circuit de la dépense"
            tab="Circuit de la dépense"
            meta="Chaque dossier suit les étapes du circuit national ou du circuit PTF, avec l’acteur qui le détient et son délai en jours ouvrables"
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
                <div className="grid gap-4 lg:grid-cols-2">
                    {(['national', 'ptf'] as const).map((circuit) => {
                        const list = files.filter((f) => f.circuit === circuit);
                        return (
                            <section key={circuit} className={cn('grid content-start gap-3 rounded-[6px] p-3 ring-1', circuit === 'national' ? 'bg-[#FFF6EC] ring-[#F2D3B4] dark:bg-white/5 dark:ring-white/10' : 'bg-[#F3F8F5] ring-[#CFE6D9] dark:bg-white/5 dark:ring-white/10')}>
                                <header>
                                    <h2 className="text-dgf-ink text-sm font-bold">{CIRCUIT_INFO[circuit].title}</h2>
                                    <p className="text-dgf-muted text-xs">{circuit === 'national' ? 'Payé par l’État, via l’agent comptable.' : 'Payé par le bailleur : compte spécial ou paiement direct.'}</p>
                                </header>
                                {list.length === 0 ? (
                                    <p className="text-dgf-muted text-sm">Aucun dossier sur ce circuit.</p>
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
        <section className={cn('dgf-panel p-5', f.pending?.late && 'ring-dgf-danger/40 ring-1')}>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-dgf-ink text-sm font-semibold">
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
                    className="border-dgf-rule mt-4 grid gap-2 border-t pt-3 md:grid-cols-[10rem_13rem_minmax(0,1fr)_auto] md:items-end"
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

/** The two circuits, step by step: who acts, what they do, within which delay and with which documents. */
function CircuitGuide({ steps }: { steps: Props['steps'] }) {
    const [open, setOpen] = useState<'national' | 'ptf' | null>(null);
    return (
        <section className="dgf-panel">
            <header className="border-b border-[#F1EFEA] px-5 py-3.5 dark:border-white/10">
                <h2 className="dgf-eyebrow text-dgf-ink">Comment fonctionnent les circuits</h2>
            </header>
            <div className="grid gap-4 p-5 lg:grid-cols-2">
                {(['national', 'ptf'] as const).map((c) => (
                    <div key={c} className="border-dgf-line rounded-2xl border p-4">
                        <p className="text-dgf-ink font-semibold">{CIRCUIT_INFO[c].title}</p>
                        <p className="text-dgf-muted mt-1 text-sm">{CIRCUIT_INFO[c].when}</p>
                        <p className="mt-2 text-sm">{CIRCUIT_INFO[c].how}</p>
                        <p className="text-dgf-orange-ink mt-2 text-xs font-semibold">{CIRCUIT_INFO[c].total}</p>
                        <button
                            type="button"
                            aria-expanded={open === c}
                            onClick={() => setOpen(open === c ? null : c)}
                            className="dgf-link mt-3 text-xs"
                        >
                            {open === c ? 'Masquer les étapes' : `Voir les ${steps[c].length} étapes`}
                        </button>
                        {open === c && (
                            <ol className="divide-dgf-rule border-dgf-rule mt-3 divide-y border-t">
                                {steps[c].map((st) => (
                                    <li key={st.code} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-2 py-2 text-sm">
                                        <span className="text-dgf-orange-ink font-mono text-xs font-bold">Étape {st.code}</span>
                                        <span className="min-w-0">
                                            <b>{st.actor}</b> · {st.name}
                                            <span className="text-dgf-muted block text-xs">
                                                {st.target_days ? `${st.target_days} j ouvrables` : 'Délai en attente de validation DSEPPP'}
                                                {st.documents && ` · pièces : ${st.documents}`}
                                            </span>
                                        </span>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </div>
                ))}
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
        <div className="mt-4">
            <div className="mb-2 flex items-center justify-between text-xs">
                <span className="text-dgf-muted font-semibold">
                    {passed} étape{passed > 1 ? 's' : ''} franchie{passed > 1 ? 's' : ''} sur {f.stages.length} · {f.totalDays} j ouvrables depuis
                    l’ouverture
                </span>
            </div>
            <ol className="flex gap-0 overflow-x-auto pb-1" aria-label={`Étapes du dossier ${f.reference}`}>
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
                        <li key={x.code} className="relative min-w-[9.5rem] flex-1">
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
                                    'relative flex w-full flex-col items-center gap-1 rounded-xl px-1.5 pt-0 pb-2 text-center transition-colors',
                                    selected === i ? 'bg-dgf-orange-wash dark:bg-white/5' : 'hover:bg-[#F6F5F2] dark:hover:bg-white/5',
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
                                <span className="text-dgf-ink line-clamp-2 text-[0.72rem] leading-tight font-semibold">{x.actor}</span>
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
                <div className="border-dgf-line mt-2 grid gap-3 rounded-2xl border bg-[#FCFBF9] p-4 text-sm md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] dark:border-white/10 dark:bg-white/5">
                    <div className="min-w-0">
                        <p className="text-dgf-orange-ink text-[0.7rem] font-bold tracking-wide uppercase">
                            Étape {st.code} · {STAGE_LABEL[st.status]}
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
