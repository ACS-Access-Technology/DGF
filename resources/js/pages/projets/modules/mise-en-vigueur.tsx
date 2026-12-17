import { StatTile, Tabs } from '@/components/dgf/form';
import { ModulePage } from '@/components/dgf/module-page';
import { Empty, StatusPill } from '@/components/dgf/registre';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Check, CheckCircle2, CircleDashed, Clock, FileSignature, Hourglass, MinusCircle, PenLine, ShieldCheck, Upload } from 'lucide-react';
import { useState, type FormEvent } from 'react';

type Condition = {
    id: number;
    category: number | null;
    title: string;
    responsible: string | null;
    dueOn: string | null;
    status: string;
    satisfiedOn: string | null;
    late: boolean;
};
type Row = {
    id: number;
    reference: string;
    donor: string | null;
    project: { id: number; code: string; title: string; status: string };
    signedOn: string | null;
    effectiveOn: string | null;
    delay: number | null;
    conditions: Condition[];
    satisfied: number;
};
type Filter = 'toutes' | 'attente' | 'retard';

const STATUS: Record<string, string> = {
    a_faire: 'À faire',
    ouverte: 'À faire',
    en_cours: 'En cours',
    satisfaite: 'Satisfaite',
    levee: 'Satisfaite',
    non_applicable: 'Non applicable',
};
const normal = (s: string) => (s === 'ouverte' ? 'a_faire' : s === 'levee' ? 'satisfaite' : STATUS[s] ? s : 'a_faire');
const isMet = (s: string) => ['satisfaite', 'levee', 'non_applicable'].includes(s);
const lateOf = (r: Row) => r.conditions.filter((c) => c.late).length;

/** Démarrer: entry into force and the six precedent conditions of every agreement (01 § 5.4, alerts A01 to A03). */
export default function MiseEnVigueur({ target, rows, canUpdate }: { target: number | null; rows: Row[]; canUpdate: boolean }) {
    const groups = groupByProject(rows);
    const pending = groups.filter((g) => g.some((r) => !r.effectiveOn && r.signedOn));
    const late = groups.reduce((n, g) => {
        const keys = new Set(g.flatMap((r) => r.conditions.filter((c) => c.late).map((c) => `${c.category}|${c.title}`)));
        return n + keys.size;
    }, 0);
    const ready = groups.filter((g) => g.every((r) => r.conditions.length > 0 && r.satisfied === r.conditions.length)).length;
    const withLate = groups.filter((g) => g.some((r) => lateOf(r) > 0));
    const [filter, setFilter] = useState<Filter>('toutes');
    const shown = groups
        .filter((g) => (filter === 'attente' ? g.some((r) => !r.effectiveOn && r.signedOn) : filter === 'retard' ? g.some((r) => lateOf(r) > 0) : true))
        .sort((a, b) => b.reduce((n, r) => n + lateOf(r), 0) - a.reduce((n, r) => n + lateOf(r), 0));

    return (
        <ModulePage
            module="preparation"
            title="Préparation et démarrage"
            tab="Mise en vigueur et conditions préalables"
            meta="De la signature au premier décaissement : formalités de mise en vigueur et conditions préalables, une fois par projet"
        >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatTile icon={FileSignature} tone="ink" label="Projets suivis" value={groups.length} note={`${rows.length} convention${rows.length > 1 ? 's' : ''}`} />
                <StatTile
                    icon={Hourglass}
                    tone="orange"
                    label="En attente de mise en vigueur"
                    value={pending.length}
                    note={target ? `délai cible ${target} j après la signature` : 'délai cible à valider'}
                />
                <StatTile icon={AlertTriangle} tone={late ? 'alert' : 'green'} label="Conditions en retard" value={late} note={late ? 'à lever en priorité' : 'aucun retard'} />
                <StatTile icon={ShieldCheck} tone="green" label="Prêtes au 1er décaissement" value={ready} note="six conditions levées" />
            </div>

            <Tabs<Filter>
                label="Filtrer les conventions"
                value={filter}
                onChange={setFilter}
                tabs={[
                    { key: 'toutes', label: 'Tous les projets', count: groups.length },
                    { key: 'attente', label: 'En attente de mise en vigueur', icon: Hourglass, count: pending.length },
                    { key: 'retard', label: 'Avec une condition en retard', icon: AlertTriangle, count: withLate.length },
                ]}
            />

            {shown.length === 0 ? (
                <Empty>{rows.length === 0 ? 'Aucune convention dans votre périmètre.' : 'Aucun projet dans cette catégorie.'}</Empty>
            ) : (
                shown.map((agreements) => (
                    <ProjectCard key={agreements[0].project.id} agreements={agreements} target={target} canUpdate={canUpdate} />
                ))
            )}
        </ModulePage>
    );
}

/** One card per project: cofinancing agreements repeat the same six conditions. */
function groupByProject(rows: Row[]): Row[][] {
    const order: number[] = [];
    const map = new Map<number, Row[]>();
    for (const row of rows) {
        if (!map.has(row.project.id)) order.push(row.project.id);
        map.set(row.project.id, [...(map.get(row.project.id) ?? []), row]);
    }
    return order.map((id) => map.get(id)!);
}

function ProjectCard({ agreements, target, canUpdate }: { agreements: Row[]; target: number | null; canUpdate: boolean }) {
    const lead = agreements.find((r) => r.signedOn && !r.effectiveOn) ?? agreements[0];
    const total = lead.conditions.length || 6;
    const allMet = lead.conditions.length > 0 && lead.satisfied === lead.conditions.length;
    const lateCount = lateOf(lead);
    return (
        <section className={cn('dgf-panel overflow-hidden', lateCount > 0 && 'ring-1 ring-[#F5B4AE] dark:ring-[#B42318]/50')}>
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F1EFEA] px-5 py-4 dark:border-white/10">
                <div className="min-w-0">
                    <Link href={`/projets/${lead.project.id}#demarrage`} className="text-dgf-ink hover:text-dgf-orange-ink block font-serif text-lg leading-snug font-bold">
                        {lead.project.title}
                    </Link>
                    <p className="text-dgf-muted mt-1 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono">{lead.project.code}</span>
                        <StatusPill status={lead.project.status} />
                        <span>{agreements.length} convention{agreements.length > 1 ? 's' : ''}</span>
                    </p>
                    <ul className="mt-2 grid gap-0.5 text-xs">
                        {agreements.map((a) => (
                            <li key={a.id} className="text-dgf-muted">
                                {a.reference} · {a.donor ?? 'Bailleur non renseigné'} · signature {a.signedOn ? date(a.signedOn) : 'non renseignée'} · vigueur {a.effectiveOn ? date(a.effectiveOn) : 'en attente'}
                            </li>
                        ))}
                    </ul>
                </div>
                {lateCount > 0 && (
                    <span className="bg-dgf-danger-soft text-dgf-danger inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
                        <AlertTriangle className="size-3.5" aria-hidden />
                        {lateCount} condition{lateCount > 1 ? 's' : ''} en retard
                    </span>
                )}
            </header>

            <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                <div className="grid content-start gap-5">
                    {/* the journey from signature to the first disbursement */}
                    <ol className="grid grid-cols-3 gap-2" aria-label="Parcours de démarrage">
                        <Milestone done={!!lead.signedOn} label="Signature" value={lead.signedOn ? date(lead.signedOn) : 'Non renseignée'} />
                        <Milestone done={agreements.every((a) => a.effectiveOn)} current={!!lead.signedOn && !lead.effectiveOn} label="Mise en vigueur" value={lead.effectiveOn ? date(lead.effectiveOn) : 'En attente'} />
                        <Milestone done={allMet} current={!!lead.effectiveOn && !allMet} label="Conditions préalables" value={`${lead.satisfied} / ${total} levées`} />
                    </ol>
                    <DelayGauge delay={lead.delay} target={target} effective={!!lead.effectiveOn} />
                    <p className="text-dgf-muted text-xs">
                        {allMet
                            ? 'Toutes les conditions sont levées : le premier décaissement peut être demandé.'
                            : `${Math.max(total - lead.satisfied, 0)} condition(s) restent à lever.`}
                    </p>
                </div>

                {lead.conditions.length === 0 ? (
                    <Empty>Les six conditions sont créées à la saisie de la date de signature.</Empty>
                ) : (
                    <ul className="grid content-start gap-2 sm:grid-cols-2 min-[1600px]:grid-cols-3">
                        {lead.conditions.map((c) => (
                            <ConditionTile key={c.id} condition={c} canUpdate={canUpdate} />
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}

function Milestone({ done, current = false, label, value }: { done: boolean; current?: boolean; label: string; value: string }) {
    return (
        <li
            className={cn(
                'relative rounded-2xl px-3 py-2.5',
                done ? 'bg-dgf-green-soft dark:bg-[#27865B]/20' : current ? 'bg-dgf-orange-wash ring-2 ring-[#E98735]' : 'bg-[#F7F6F3] dark:bg-white/5',
            )}
        >
            <span className={cn('flex items-center gap-1.5 text-xs font-semibold', done ? 'text-dgf-green-ink' : current ? 'text-dgf-orange-ink' : 'text-dgf-muted')}>
                {done ? <Check className="size-3.5" aria-hidden /> : current ? <Clock className="size-3.5" aria-hidden /> : <CircleDashed className="size-3.5" aria-hidden />}
                {label}
            </span>
            <span className="text-dgf-ink mt-0.5 block text-sm font-bold">{value}</span>
        </li>
    );
}

/** Days since signature against the [P] target: the bar fills up to the target mark, then turns red beyond it. */
function DelayGauge({ delay, target, effective }: { delay: number | null; target: number | null; effective: boolean }) {
    if (delay === null) return <p className="text-dgf-muted text-sm">Délai non calculable : date de signature non saisie.</p>;
    const over = target !== null && delay > target;
    const scale = Math.max(delay, target ?? 0) * 1.1 || 1;
    return (
        <div>
            <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-dgf-muted font-semibold">{effective ? 'Délai de mise en vigueur' : 'Jours écoulés depuis la signature'}</span>
                <span className={cn('dgf-num font-bold', over ? 'text-dgf-danger' : 'text-dgf-ink')}>
                    {delay} j{target ? ` · cible ${target} j` : ''}
                </span>
            </div>
            <div className="relative mt-1.5 h-3 overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-white/10">
                <span
                    className={cn('block h-full rounded-full', over ? 'bg-[#B42318]' : effective ? 'bg-[#27865B]' : 'bg-[#E98735]')}
                    style={{ width: `${(delay / scale) * 100}%` }}
                />
                {target !== null && <span aria-hidden className="absolute inset-y-0 w-0.5 bg-[#273142]/70 dark:bg-white/70" style={{ left: `${(target / scale) * 100}%` }} />}
            </div>
            {over && (
                <p className="text-dgf-danger mt-1 text-xs font-semibold">
                    Dépassement de {delay - (target ?? 0)} j{effective ? '' : ' : mise en vigueur toujours en attente'}
                </p>
            )}
        </div>
    );
}

function ConditionTile({ condition: c, canUpdate }: { condition: Condition; canUpdate: boolean }) {
    const met = isMet(c.status);
    const locked = c.status === 'satisfaite' || c.status === 'levee';
    const Icon = met ? (c.status === 'non_applicable' ? MinusCircle : CheckCircle2) : c.late ? AlertTriangle : normal(c.status) === 'en_cours' ? PenLine : CircleDashed;
    // owner request of 02/12/2026: the status is never chosen; a condition is lifted by its date (or set aside as not applicable)
    const form = useForm<{ satisfied_on: string; not_applicable: boolean; responsible: string | null; due_on: string | null; proof: File | null }>({
        satisfied_on: c.satisfiedOn ?? '',
        not_applicable: c.status === 'non_applicable',
        responsible: c.responsible,
        due_on: c.dueOn,
        proof: null,
    });
    const save = (e: FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({ ...data, satisfied_on: data.not_applicable ? null : data.satisfied_on || null }));
        form.post(`/conditions/${c.id}`, { preserveScroll: true, forceFormData: true });
    };
    return (
        <li
            className={cn(
                'flex min-w-0 flex-col gap-2 rounded-2xl border p-3.5',
                met
                    ? 'border-[#CFE7DA] bg-[#F6FBF8] dark:border-[#27865B]/40 dark:bg-[#27865B]/10'
                    : c.late
                      ? 'border-[#F5B4AE] bg-[#FFF8F7] dark:border-[#B42318]/50 dark:bg-[#B42318]/10'
                      : 'border-[#EEEDEA] bg-white dark:border-white/10 dark:bg-white/[0.03]',
            )}
        >
            <div className="flex items-start gap-2.5">
                <Icon aria-hidden className={cn('mt-0.5 size-4.5 shrink-0', met ? 'text-dgf-green' : c.late ? 'text-dgf-danger' : 'text-dgf-orange-ink')} />
                <p className="text-dgf-ink min-w-0 text-sm leading-snug font-semibold">
                    {c.category && <span className="text-dgf-muted mr-1 font-mono">{c.category}.</span>}
                    {c.title}
                </p>
            </div>
            <p className="text-dgf-muted text-xs">{c.responsible ?? 'Responsable non renseigné'}</p>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                <span className={cn('text-xs font-semibold', met ? 'text-dgf-green-ink' : c.late ? 'text-dgf-danger' : 'text-dgf-muted')}>
                    {c.satisfiedOn ? `Levée le ${date(c.satisfiedOn)}` : c.dueOn ? `${c.late ? 'Échue le' : 'Échéance'} ${date(c.dueOn)}` : 'Selon convention'}
                </span>
                <span className={cn('rounded-full px-2 py-0.5 text-[0.7rem] font-bold', met ? 'bg-[#EAF5EE] text-[#1F6E4A]' : 'bg-[#F1F2F4] text-[#5F6B7C] dark:bg-white/10 dark:text-white/80')}>
                    {STATUS[normal(c.status)] ?? c.status}
                </span>
                {canUpdate && (
                    <form onSubmit={save} className="grid w-full gap-1.5 border-t border-[#EFEEEA] pt-2 dark:border-white/10">
                        {locked ? (
                            <>
                                <p className="text-dgf-muted text-[0.68rem]">Condition levée. Pour la rouvrir, effacez la date et joignez un justificatif.</p>
                                <input type="date" aria-label={`Levée le : ${c.title}`} value={form.data.satisfied_on} max={new Date().toISOString().slice(0, 10)} onChange={(e) => form.setData('satisfied_on', e.target.value)} className="border-dgf-line rounded-lg border bg-white px-2 py-1 text-xs dark:bg-transparent" />
                                {!form.data.satisfied_on && (
                                    <label className="dgf-btn inline-flex h-8 w-full cursor-pointer items-center justify-center gap-2 bg-[#E98735] px-3 text-xs font-semibold text-[#273142]">
                                        <Upload className="size-3.5" /> {form.data.proof ? form.data.proof.name : 'Importer le justificatif'}
                                        <input type="file" required onChange={(e) => form.setData('proof', e.target.files?.[0] ?? null)} className="sr-only" />
                                    </label>
                                )}
                            </>
                        ) : (
                            <div className="flex flex-wrap items-center gap-2">
                                <label className="text-dgf-muted flex items-center gap-1.5 text-[0.7rem]">
                                    Levée le
                                    <input type="date" aria-label={`Levée le : ${c.title}`} disabled={form.data.not_applicable} value={form.data.satisfied_on} max={new Date().toISOString().slice(0, 10)} onChange={(e) => form.setData('satisfied_on', e.target.value)} className="border-dgf-line rounded-lg border bg-white px-2 py-1 text-xs dark:bg-transparent" />
                                </label>
                                <label className="text-dgf-muted flex items-center gap-1.5 text-[0.7rem]">
                                    <input type="checkbox" checked={form.data.not_applicable} onChange={(e) => form.setData('not_applicable', e.target.checked)} /> Non applicable
                                </label>
                            </div>
                        )}
                        {Object.values(form.errors)[0] && <p className="text-dgf-danger text-[0.68rem]">{Object.values(form.errors)[0]}</p>}
                        <button type="submit" disabled={!form.isDirty || form.processing} className="bg-dgf-orange text-dgf-ink rounded-[5px] px-2 py-1 text-xs font-semibold disabled:opacity-50">
                            Enregistrer
                        </button>
                    </form>
                )}
            </div>
        </li>
    );
}
