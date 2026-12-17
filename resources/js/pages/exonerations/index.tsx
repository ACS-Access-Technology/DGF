import { confirmDialog } from '@/components/dgf/ask';
import { CountUp } from '@/components/dgf/count-up';
import { ExemptionReviews, type Review } from '@/components/dgf/exemption-reviews';
import { Btn, Field, FilterChip, SelectInput, StatTile, TextInput } from '@/components/dgf/form';
import { ModulePage } from '@/components/dgf/module-page';
import { Empty, Section, Tag } from '@/components/dgf/registre';
import { date, money, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { CheckSquare, Clock, Landmark, Plus, ReceiptText, Send, Square, TriangleAlert, Wallet } from 'lucide-react';
import { useState } from 'react';

type Exemption = {
    id: number;
    reference: string;
    nature: string;
    administration: string;
    amount: number;
    checklist: { label: string; done: boolean }[];
    status: 'constitution' | 'instruction' | 'approuve' | 'rejete';
    complete: boolean;
    submitted_on: string | null;
    decided_on: string | null;
    elapsed: number | null;
    max_days: number;
    late: boolean;
    project: { id: number; code: string; title: string };
    reviews: Review[];
    blockers: number;
};
type Options = {
    projects: { id: number; code: string; title: string; markets: { id: number; reference: string; title: string }[] }[];
    administrations: string[];
    pieces: string[];
    maxDays: number;
};
type Counterpart = {
    project: { id: number; code: string; title: string };
    months: { month: number; need: number; budgeted: number; mobilized: number }[];
    need: number;
    budgeted: number;
    mobilized: number;
};
type Props = {
    exemptions: Exemption[];
    delays: Record<string, number>;
    year: number;
    counterpart: Counterpart[];
    can: { create: boolean; update: boolean; validate: boolean };
    options: Options;
};

const PIECE_OWNER: Record<string, string> = {
    'Demande signée du coordonnateur': 'UGP',
    'Copie de l’accord de financement': 'DGF',
    'Marché approuvé': 'PGDP',
    'Liste quantitative des biens': 'DGI',
    'Factures pro forma': 'DGD',
};

const STATUS: Record<Exemption['status'], { label: string; tone: 'neutral' | 'warn' | 'done' | 'danger' }> = {
    constitution: { label: 'Dossier en constitution', tone: 'neutral' },
    instruction: { label: 'En instruction', tone: 'warn' },
    approuve: { label: 'Arrêté obtenu', tone: 'done' },
    rejete: { label: 'Rejeté', tone: 'danger' },
};
const NATURE: Record<string, string> = { douaniere: 'douanière', fiscale: 'fiscale', autre: 'autre' };

/** Delay bar (02 § 2.2): green within the delay, orange when exceeded but obtained, red when exceeded and still pending. */
// `late` only flags pending files (A06); a file obtained after its delay is exceeded too.
const exceeded = (e: Exemption) => (e.elapsed ?? 0) > e.max_days;
const delayTone = (e: Exemption) => (!exceeded(e) ? 'bg-dgf-green' : e.decided_on ? 'bg-dgf-orange' : 'bg-dgf-danger');

type Filter = 'tous' | Exemption['status'];

export default function Exemptions({ exemptions, delays, year, counterpart, can, options }: Props) {
    const page = usePage<SharedData>();
    const errors = page.props.errors as Record<string, string>;
    const direction = page.props.activeContext === 'ugp' ? 'UGP' : page.props.activeContext === 'dseppp' ? 'DGF' : null;
    const [creating, setCreating] = useState(false);
    const [filter, setFilter] = useState<Filter>('tous');
    const shown = exemptions.filter((e) => filter === 'tous' || e.status === filter);
    const transmit = async (e: Exemption) =>
        (await confirmDialog({
            title: `Transmettre le dossier ${e.reference} ?`,
            message: 'Le dossier part aux administrations ; les pièces ne pourront plus être modifiées.',
            confirmLabel: 'Transmettre',
        })) &&
        router.post(`/exonerations/${e.id}/transmettre`, {}, { preserveScroll: true });
    const need = counterpart.reduce((a, c) => a + c.need, 0);
    const budgeted = counterpart.reduce((a, c) => a + c.budgeted, 0);
    const mobilized = counterpart.reduce((a, c) => a + c.mobilized, 0);

    return (
        <ModulePage
            module="exonerations"
            title="Exonérations et contrepartie de l’État"
            tab="Dossiers d’exonération"
            meta="Procédures d’exonération tracées pièce par pièce ; besoins de contrepartie rapprochés des dotations."
            actions={
                can.create && (
                    <Btn icon={Plus} onClick={() => setCreating(true)}>
                        Nouveau dossier
                    </Btn>
                )
            }
        >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatTile
                    icon={ReceiptText}
                    label="Dossiers d’exonération"
                    value={exemptions.length}
                    note={`${exemptions.filter((e) => e.status === 'instruction').length} en instruction`}
                />
                <StatTile
                    icon={Clock}
                    label="Hors délai"
                    value={exemptions.filter((e) => e.late).length}
                    note="au-delà du délai maximal"
                    tone={exemptions.some((e) => e.late) ? 'alert' : 'green'}
                />
                <StatTile icon={Wallet} label={`Besoins de contrepartie ${year}`} value={moneyShort(need)} note="FCFA, issus des PTBA" tone="ink" />
                <StatTile
                    icon={Landmark}
                    // taux de mobilisation = mobilisé ÷ inscrit (02 § 2.2), as on the counterpart tab
                    label="Taux de mobilisation"
                    value={budgeted ? pct((mobilized / budgeted) * 100) : 'Non calculable'}
                    note={
                        <Link href="/exonerations/contrepartie" className="dgf-link">
                            {moneyShort(mobilized)} mobilisés sur {moneyShort(budgeted)} inscrits · détail
                        </Link>
                    }
                    tone="green"
                />
            </div>

            <>
                {creating && <NewExemption options={options} onClose={() => setCreating(false)} />}
                {errors.checklist && <p className="bg-dgf-danger-soft text-dgf-danger rounded-xl p-3 text-sm font-medium">{errors.checklist}</p>}
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par statut">
                    {(['tous', 'constitution', 'instruction', 'approuve', 'rejete'] as Filter[]).map((f) => (
                        <FilterChip
                            key={f}
                            active={filter === f}
                            onClick={() => setFilter(f)}
                            count={f === 'tous' ? exemptions.length : exemptions.filter((e) => e.status === f).length}
                        >
                            {f === 'tous' ? 'Tous' : STATUS[f].label}
                        </FilterChip>
                    ))}
                </div>
                {shown.length === 0 && <Empty>Aucun dossier pour ce filtre.</Empty>}
                <div className="grid gap-4 xl:grid-cols-2">
                    {shown.map((e) => {
                        const done = e.checklist.filter((c) => c.done).length;
                        return (
                            <article key={e.id} className="dgf-panel flex flex-col gap-3 p-5">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="text-dgf-muted font-mono text-xs">
                                            {e.reference} · {e.project.code}
                                        </p>
                                        <p className="font-semibold">
                                            Exonération {NATURE[e.nature] ?? e.nature} · {e.administration}
                                        </p>
                                        <p className="dgf-num font-serif text-xl font-bold text-[#9C5118]">{money(e.amount)}</p>
                                    </div>
                                    <span className="flex flex-col items-end gap-1">
                                        <Tag tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Tag>
                                        {e.blockers > 0 && <Tag tone="danger">Blocage signalé par l’UGP</Tag>}
                                    </span>
                                </div>
                                <Link href={`/projets/${e.project.id}#finances`} className="dgf-link -mt-2 text-xs">
                                    {e.project.title}
                                </Link>
                                <div>
                                    <div className="mb-1.5 flex items-center justify-between text-xs">
                                        <span className="font-semibold text-[#4A5363]">Pièces requises</span>
                                        <span className={cn('font-bold', e.complete ? 'text-dgf-green-ink' : 'text-[#9C5118]')}>
                                            {done}/{e.checklist.length}
                                        </span>
                                    </div>
                                    <ul className="grid gap-1">
                                        {e.checklist.map((c, i) => {
                                            const owner = PIECE_OWNER[c.label] ?? 'UGP';
                                            const assembling = direction === 'UGP';
                                            const foreign = !assembling && owner !== direction;
                                            const canTick = can.update && e.status === 'constitution' && (assembling || owner === direction);
                                            return (
                                                <li key={i}>
                                                    <button
                                                        type="button"
                                                        disabled={!canTick}
                                                        onClick={() => router.post(`/exonerations/${e.id}/piece`, { index: i }, { preserveScroll: true })}
                                                        className="enabled:hover:bg-dgf-orange-wash flex w-full items-center gap-2 px-1 py-0.5 text-left text-sm disabled:cursor-default"
                                                    >
                                                        {c.done ? (
                                                            <CheckSquare className="text-dgf-green size-4 shrink-0" />
                                                        ) : (
                                                            <Square className="size-4 shrink-0 text-[#D6D3CC]" />
                                                        )}
                                                        <span className="min-w-0">
                                                            <span className={cn('block', c.done ? 'text-dgf-ink' : 'text-dgf-muted')}>{c.label}</span>
                                                            <span className={cn('block text-[0.68rem]', foreign ? 'text-[#9C5118]' : 'text-dgf-green-ink')}>
                                                                Ressort : {owner}
                                                                {foreign ? ' — hors de la direction connectée' : assembling && owner !== 'UGP' ? ' — l’UGP constitue la pièce, le visa reste à l’administration' : ''}
                                                            </span>
                                                        </span>
                                                    </button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>
                                {e.submitted_on && (
                                    <div>
                                        <div className="text-dgf-muted mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
                                            <span className="whitespace-nowrap">Transmis le {date(e.submitted_on)}</span>
                                            <span
                                                className={cn(
                                                    'dgf-num font-bold whitespace-nowrap',
                                                    exceeded(e)
                                                        ? e.decided_on
                                                            ? 'text-[#9C5118] dark:text-[#FFB36B]'
                                                            : 'text-dgf-danger'
                                                        : 'text-dgf-ink',
                                                )}
                                            >
                                                {e.decided_on
                                                    ? `Obtenu en ${e.elapsed} j (max ${e.max_days} j${exceeded(e) ? `, +${(e.elapsed ?? 0) - e.max_days} j` : ''})`
                                                    : `${e.elapsed} j / ${e.max_days} j max`}
                                            </span>
                                        </div>
                                        <span className="block h-2 rounded-full bg-[#F1EFEA] dark:bg-white/10">
                                            <span
                                                className={cn('block h-full rounded-full', delayTone(e))}
                                                style={{ width: `${Math.min((e.elapsed ?? 0) / e.max_days, 1) * 100}%` }}
                                            />
                                        </span>
                                    </div>
                                )}
                                {e.reviews.length > 0 && (
                                    <ExemptionReviews
                                        id={e.id}
                                        reference={e.reference}
                                        reviews={e.reviews}
                                        direction={direction ?? ''}
                                        canReview={can.validate && e.status === 'instruction'}
                                    />
                                )}
                                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[#F1EFEA] pt-3">
                                    {e.status === 'constitution' && can.update && (
                                        <Btn
                                            icon={Send}
                                            className="flex-1"
                                            disabled={!e.complete}
                                            title={e.complete ? undefined : 'Pièces manquantes'}
                                            onClick={() => transmit(e)}
                                        >
                                            {e.complete
                                                ? 'Transmettre aux administrations'
                                                : `Transmettre (${e.checklist.length - done} pièce(s) manquante(s))`}
                                        </Btn>
                                    )}
                                    {e.status === 'constitution' && !can.update && (
                                        <span className="text-dgf-muted text-xs">En constitution par l’unité de gestion du projet.</span>
                                    )}
                                    {e.late && (
                                        <span className="text-dgf-danger inline-flex items-center gap-1 text-xs font-semibold">
                                            <TriangleAlert className="size-3.5" /> Délai maximal dépassé
                                        </span>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
                <Section title="Délais moyens de traitement" aside="dossiers décidés, par administration">
                    {Object.keys(delays).length === 0 ? (
                        <Empty>Aucun dossier décidé.</Empty>
                    ) : (
                        <div className="flex flex-wrap gap-3">
                            {Object.entries(delays).map(([a, v]) => (
                                <div key={a} className="rounded-2xl border border-[#E8E7E3] px-4 py-3">
                                    <p className="text-dgf-muted text-xs font-semibold">{a}</p>
                                    <p className="dgf-num font-serif text-2xl font-bold">
                                        <CountUp value={`${String(v).replace('.', ',')} j`} />
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </Section>
            </>
        </ModulePage>
    );
}

/** A new exemption file: project, purchase, nature, lead administration and amount; the pieces to collect come from the settings. */
function NewExemption({ options, onClose }: { options: Options; onClose: () => void }) {
    const form = useForm({
        project_id: String(options.projects[0]?.id ?? ''),
        market_id: '',
        nature: 'douaniere',
        administration: 'DGD',
        amount_xof: '',
        max_days: String(options.maxDays),
    });
    const markets = options.projects.find((p) => String(p.id) === form.data.project_id)?.markets ?? [];

    return (
        <form
            className="dgf-panel grid gap-3 p-5 md:grid-cols-3"
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/exonerations', { preserveScroll: true, onSuccess: onClose });
            }}
        >
            <p className="text-dgf-ink font-semibold md:col-span-3">Nouveau dossier d’exonération</p>
            <Field label="Projet" error={form.errors.project_id}>
                {(id) => (
                    <SelectInput
                        id={id}
                        value={form.data.project_id}
                        onChange={(e) => form.setData({ ...form.data, project_id: e.target.value, market_id: '' })}
                    >
                        {options.projects.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.code} · {p.title}
                            </option>
                        ))}
                    </SelectInput>
                )}
            </Field>
            <Field label="Marché concerné (facultatif)" error={form.errors.market_id}>
                {(id) => (
                    <SelectInput id={id} value={form.data.market_id} onChange={(e) => form.setData('market_id', e.target.value)}>
                        <option value="">Aucun marché</option>
                        {markets.map((m) => (
                            <option key={m.id} value={m.id}>
                                {m.reference} · {m.title}
                            </option>
                        ))}
                    </SelectInput>
                )}
            </Field>
            <Field label="Nature" error={form.errors.nature}>
                {(id) => (
                    <SelectInput id={id} value={form.data.nature} onChange={(e) => form.setData('nature', e.target.value)}>
                        <option value="douaniere">Douanière</option>
                        <option value="fiscale">Fiscale</option>
                    </SelectInput>
                )}
            </Field>
            <Field label="Administration chef de file" error={form.errors.administration}>
                {(id) => (
                    <SelectInput id={id} value={form.data.administration} onChange={(e) => form.setData('administration', e.target.value)}>
                        {options.administrations.map((a) => (
                            <option key={a}>{a}</option>
                        ))}
                    </SelectInput>
                )}
            </Field>
            <Field label="Montant des biens (FCFA)" error={form.errors.amount_xof}>
                {(id) => (
                    <TextInput
                        id={id}
                        inputMode="numeric"
                        value={form.data.amount_xof}
                        onChange={(e) => form.setData('amount_xof', e.target.value)}
                    />
                )}
            </Field>
            <Field label="Délai maximal (jours)" error={form.errors.max_days}>
                {(id) => (
                    <TextInput id={id} type="number" min={1} value={form.data.max_days} onChange={(e) => form.setData('max_days', e.target.value)} />
                )}
            </Field>
            <p className="text-dgf-muted text-xs md:col-span-3">Pièces à réunir avant transmission : {options.pieces.join(' · ')}.</p>
            <div className="flex justify-end gap-2 md:col-span-3">
                <Btn variant="secondary" type="button" onClick={onClose}>
                    Annuler
                </Btn>
                <Btn type="submit" busy={form.processing}>
                    Créer le dossier
                </Btn>
            </div>
        </form>
    );
}
