import { Btn, Field, SelectInput, TextInput } from '@/components/dgf/form';
import { Counter, ModulePage } from '@/components/dgf/module-page';
import { Empty } from '@/components/dgf/registre';
import { date, money, moneyShort } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import { Plus } from 'lucide-react';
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
    timeline: { code: string | null; date: string; outcome: string; note: string | null }[];
    totalDays: number;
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
            title="Financement et dépense"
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
                <div className="grid gap-4">
                    {files.map((f) => (
                        <FileCard key={`${f.project.id}-${f.reference}`} file={f} steps={steps[f.circuit]} canAct={canOpen} />
                    ))}
                </div>
            )}
        </ModulePage>
    );
}

function FileCard({ file: f, steps, canAct }: { file: File; steps: Step[]; canAct: boolean }) {
    const done = new Map(f.timeline.filter((t) => t.code).map((t) => [t.code, t]));
    const form = useForm({
        project_id: f.project.id,
        reference: f.reference,
        date: new Date().toISOString().slice(0, 10),
        outcome: 'franchie',
        note: '',
    });
    const canDefer = f.pending && ['3', '4'].includes(f.pending.code);
    // 3a only appears when the visa was deferred
    const shown = steps.filter((s) => s.code !== '3a' || done.has('3a') || f.pending?.code === '3a');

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
            {f.pending && (
                <p className="mt-2 text-sm">
                    Étape {f.pending.code} en cours : <b>{f.pending.action}</b>. Dossier détenu par <b>{f.pending.actor}</b>.
                </p>
            )}
            <ol className="mt-4 flex flex-wrap gap-1.5" aria-label="Étapes du dossier">
                {shown.map((s) => {
                    const t = done.get(s.code);
                    const current = f.pending?.code === s.code;
                    return (
                        <li
                            key={s.code}
                            title={`${s.actor} · ${s.name}${s.target_days ? ` · ${s.target_days} j` : ''}`}
                            className={cn(
                                'min-w-16 rounded-lg px-2 py-1.5 text-center text-[0.7rem] font-semibold',
                                t && t.outcome === 'differee' && 'bg-dgf-warn-soft text-dgf-warn',
                                t && t.outcome === 'rejetee' && 'bg-dgf-danger-soft text-dgf-danger',
                                t && t.outcome === 'franchie' && 'bg-dgf-green-soft text-dgf-green-ink',
                                !t && current && (f.pending?.late ? 'bg-dgf-danger text-white' : 'bg-[#E98735] text-[#273142]'),
                                !t && !current && 'text-dgf-muted bg-[#F1EFEA] dark:bg-white/10',
                            )}
                        >
                            Étape {s.code}
                            <span className="block font-normal">{t ? date(t.date) : current ? 'en cours' : 'à venir'}</span>
                        </li>
                    );
                })}
            </ol>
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
                        Enregistrer
                    </Btn>
                </form>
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
