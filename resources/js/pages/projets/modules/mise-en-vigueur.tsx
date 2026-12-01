import { StatTile, Tabs } from '@/components/dgf/form';
import { ModulePage } from '@/components/dgf/module-page';
import { Empty, StatusPill } from '@/components/dgf/registre';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Check, CheckCircle2, CircleDashed, Clock, FileSignature, Hourglass, MinusCircle, PenLine, ShieldCheck } from 'lucide-react';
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
    const pending = rows.filter((r) => !r.effectiveOn && r.signedOn);
    const late = rows.reduce((n, r) => n + lateOf(r), 0);
    const ready = rows.filter((r) => r.conditions.length > 0 && r.satisfied === r.conditions.length).length;
    const [filter, setFilter] = useState<Filter>('toutes');
    const shown = rows
        .filter((r) => (filter === 'attente' ? !r.effectiveOn && r.signedOn : filter === 'retard' ? lateOf(r) > 0 : true))
        // the agreements that need action first: late conditions, then waiting for entry into force
        .sort((a, b) => lateOf(b) - lateOf(a) || Number(!!a.effectiveOn) - Number(!!b.effectiveOn));

    return (
        <ModulePage
            module="preparation"
            title="Préparation et démarrage"
            tab="Mise en vigueur et conditions préalables"
            meta="De la signature au premier décaissement : formalités de mise en vigueur et conditions préalables, convention par convention"
        >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatTile icon={FileSignature} tone="ink" label="Conventions suivies" value={rows.length} />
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
                    { key: 'toutes', label: 'Toutes', count: rows.length },
                    { key: 'attente', label: 'En attente de mise en vigueur', icon: Hourglass, count: pending.length },
                    { key: 'retard', label: 'Avec une condition en retard', icon: AlertTriangle, count: rows.filter((r) => lateOf(r) > 0).length },
                ]}
            />

            {shown.length === 0 ? (
                <Empty>{rows.length === 0 ? 'Aucune convention dans votre périmètre.' : 'Aucune convention dans cette catégorie.'}</Empty>
            ) : (
                shown.map((r) => <Agreement key={r.id} row={r} target={target} canUpdate={canUpdate} />)
            )}
        </ModulePage>
    );
}

function Agreement({ row: r, target, canUpdate }: { row: Row; target: number | null; canUpdate: boolean }) {
    const total = r.conditions.length || 6;
    const allMet = r.conditions.length > 0 && r.satisfied === r.conditions.length;
    const lateCount = lateOf(r);
    return (
        <section className={cn('dgf-panel overflow-hidden', lateCount > 0 && 'ring-1 ring-[#F5B4AE] dark:ring-[#B42318]/50')}>
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F1EFEA] px-5 py-4 dark:border-white/10">
                <div className="min-w-0">
                    <Link href={`/projets/${r.project.id}#demarrage`} className="text-dgf-ink hover:text-dgf-orange-ink block font-serif text-lg leading-snug font-bold">
                        {r.project.title}
                    </Link>
                    <p className="text-dgf-muted mt-1 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono">{r.project.code}</span>
                        <StatusPill status={r.project.status} />
                        <span>
                            Convention {r.reference} · {r.donor ?? 'Bailleur non renseigné'}
                        </span>
                    </p>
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
                        <Milestone done={!!r.signedOn} label="Signature" value={r.signedOn ? date(r.signedOn) : 'Non renseignée'} />
                        <Milestone done={!!r.effectiveOn} current={!!r.signedOn && !r.effectiveOn} label="Mise en vigueur" value={r.effectiveOn ? date(r.effectiveOn) : 'En attente'} />
                        <Milestone done={allMet} current={!!r.effectiveOn && !allMet} label="Conditions préalables" value={`${r.satisfied} / ${total} levées`} />
                    </ol>
                    <DelayGauge delay={r.delay} target={target} effective={!!r.effectiveOn} />
                    <div>
                        <p className="text-dgf-muted mb-1.5 text-xs font-semibold">Conditions du premier décaissement</p>
                        <div className="flex gap-1" aria-hidden>
                            {(r.conditions.length ? r.conditions : Array.from({ length: 6 }, () => null)).map((c, i) => (
                                <span
                                    key={c?.id ?? i}
                                    className={cn(
                                        'h-2.5 flex-1 rounded-full',
                                        !c
                                            ? 'bg-[#F1EFEA] dark:bg-white/10'
                                            : isMet(c.status)
                                              ? 'bg-[#27865B]'
                                              : c.late
                                                ? 'bg-[#B42318]'
                                                : normal(c.status) === 'en_cours'
                                                  ? 'bg-[#E98735]'
                                                  : 'bg-[#E8E7E3] dark:bg-white/20',
                                    )}
                                />
                            ))}
                        </div>
                        <p className="text-dgf-muted mt-1.5 text-xs">
                            {allMet ? 'Toutes les conditions sont levées : le premier décaissement peut être demandé.' : `${total - r.satisfied} condition(s) restent à lever.`}
                        </p>
                    </div>
                </div>

                {r.conditions.length === 0 ? (
                    <Empty>Les six conditions sont créées à la saisie de la date de signature.</Empty>
                ) : (
                    <ul className="grid content-start gap-2 sm:grid-cols-2">
                        {r.conditions.map((c) => (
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
    const form = useForm<{ status: string; satisfied_on: string | null; responsible: string | null; due_on: string | null; proof: File | null }>({
        status: normal(c.status),
        satisfied_on: c.satisfiedOn,
        responsible: c.responsible,
        due_on: c.dueOn,
        proof: null,
    });
    const update = (status: string) =>
        router.post(
            `/conditions/${c.id}`,
            { status, satisfied_on: status === 'satisfaite' ? new Date().toISOString().slice(0, 10) : null, responsible: c.responsible, due_on: c.dueOn },
            { preserveScroll: true },
        );
    const saveLocked = (e: FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({
            ...data,
            satisfied_on: data.status === 'satisfaite' ? data.satisfied_on || new Date().toISOString().slice(0, 10) : null,
        }));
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
                {locked ? (
                    <form onSubmit={saveLocked} className="grid w-full gap-1.5">
                        <p className="text-dgf-muted text-[0.68rem]">Statut satisfait. Un justificatif est obligatoire pour le modifier.</p>
                        <select
                            aria-label={`Statut de la condition ${c.category ?? ''} : ${c.title}`}
                            disabled={!canUpdate}
                            value={form.data.status}
                            onChange={(e) => form.setData('status', e.target.value)}
                            className="border-dgf-line rounded-lg border bg-white px-2 py-1 text-xs dark:bg-transparent"
                        >
                            {['a_faire', 'en_cours', 'satisfaite', 'non_applicable'].map((s) => (
                                <option key={s} value={s}>
                                    {STATUS[s]}
                                </option>
                            ))}
                        </select>
                        {form.data.status !== 'satisfaite' && (
                            <label className="text-dgf-ink text-[0.68rem] font-semibold">
                                Document justificatif
                                <input
                                    type="file"
                                    required
                                    disabled={!canUpdate}
                                    onChange={(e) => form.setData('proof', e.target.files?.[0] ?? null)}
                                    className="mt-1 block w-full text-xs font-normal"
                                />
                            </label>
                        )}
                        {form.errors.proof && <p className="text-dgf-danger text-[0.68rem]">{form.errors.proof}</p>}
                        <button type="submit" disabled={!canUpdate || form.processing} className="bg-dgf-orange text-dgf-ink rounded-[5px] px-2 py-1 text-xs font-semibold disabled:opacity-50">
                            Enregistrer
                        </button>
                    </form>
                ) : (
                    <select
                        aria-label={`Statut de la condition ${c.category ?? ''} : ${c.title}`}
                        disabled={!canUpdate}
                        value={normal(c.status)}
                        onChange={(e) => update(e.target.value)}
                        className="border-dgf-line rounded-lg border bg-white px-2 py-1 text-xs dark:bg-transparent"
                    >
                        {['a_faire', 'en_cours', 'satisfaite', 'non_applicable'].map((s) => (
                            <option key={s} value={s}>
                                {STATUS[s]}
                            </option>
                        ))}
                    </select>
                )}
            </div>
        </li>
    );
}
