import { Counter, ModulePage } from '@/components/dgf/module-page';
import { Empty } from '@/components/dgf/registre';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router } from '@inertiajs/react';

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

const STATUS: Record<string, string> = {
    a_faire: 'À faire',
    ouverte: 'À faire',
    en_cours: 'En cours',
    satisfaite: 'Satisfaite',
    levee: 'Satisfaite',
    non_applicable: 'Non applicable',
};

/** Démarrer: entry into force and the six precedent conditions of every agreement (01 § 5.4, alerts A01 to A03). */
export default function MiseEnVigueur({ target, rows, canUpdate }: { target: number | null; rows: Row[]; canUpdate: boolean }) {
    const pending = rows.filter((r) => !r.effectiveOn && r.signedOn);
    const late = rows.flatMap((r) => r.conditions).filter((c) => c.late).length;
    const update = (c: Condition, status: string) =>
        router.post(
            `/conditions/${c.id}`,
            {
                status,
                satisfied_on: status === 'satisfaite' ? new Date().toISOString().slice(0, 10) : null,
                responsible: c.responsible,
                due_on: c.dueOn,
            },
            { preserveScroll: true },
        );

    return (
        <ModulePage
            module="preparation"
            title="Préparation et démarrage"
            tab="Mise en vigueur et conditions préalables"
            meta="Formalités de mise en vigueur et conditions du premier décaissement, convention par convention"
        >
            <div className="grid gap-4 sm:grid-cols-3">
                <Counter label="Conventions suivies" value={rows.length} />
                <Counter
                    label="En attente de mise en vigueur"
                    value={pending.length}
                    tone={pending.length ? 'orange' : 'ink'}
                    note={target ? `délai cible ${target} j après la signature` : 'Délai cible en attente de validation DSEPPP'}
                />
                <Counter label="Conditions en retard" value={late} tone={late ? 'danger' : 'green'} />
            </div>
            {rows.length === 0 ? (
                <Empty>Aucune convention dans votre périmètre.</Empty>
            ) : (
                rows.map((r) => (
                    <section key={r.id} className="dgf-panel p-5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <Link href={`/projets/${r.project.id}`} className="text-dgf-ink hover:text-dgf-orange-ink min-w-0 font-semibold">
                                <span className="text-dgf-muted font-mono text-xs">{r.project.code}</span> {r.project.title}
                            </Link>
                            <span className="text-dgf-muted text-xs">
                                {r.reference} · {r.donor ?? 'Bailleur non renseigné'}
                            </span>
                        </div>
                        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-4">
                            <div>
                                <dt className="text-dgf-muted text-xs">Signature</dt>
                                <dd>{r.signedOn ? date(r.signedOn) : 'Non renseignée'}</dd>
                            </div>
                            <div>
                                <dt className="text-dgf-muted text-xs">Mise en vigueur</dt>
                                <dd>{r.effectiveOn ? date(r.effectiveOn) : 'Non intervenue'}</dd>
                            </div>
                            <div>
                                <dt className="text-dgf-muted text-xs">Délai de mise en vigueur</dt>
                                <dd className={cn('font-semibold', target && r.delay !== null && r.delay > target && 'text-dgf-danger')}>
                                    {r.delay === null
                                        ? 'Non calculable : signature non saisie'
                                        : `${r.delay} j${target ? ` (cible ${target} j)` : ''}`}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-dgf-muted text-xs">Conditions satisfaites</dt>
                                <dd>
                                    <span className="dgf-num font-semibold">{r.satisfied} / 6</span>
                                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-white/10">
                                        <span className="bg-dgf-green block h-full rounded-full" style={{ width: `${(r.satisfied / 6) * 100}%` }} />
                                    </span>
                                </dd>
                            </div>
                        </dl>
                        {r.conditions.length === 0 ? (
                            <p className="text-dgf-muted mt-3 text-sm">Conditions créées à la saisie de la date de signature.</p>
                        ) : (
                            <ul className="divide-dgf-rule border-dgf-rule mt-4 divide-y border-t">
                                {r.conditions.map((c) => (
                                    <li
                                        key={c.id}
                                        className="grid gap-2 py-2.5 text-sm md:grid-cols-[minmax(0,1fr)_12rem_9rem_10rem] md:items-center"
                                    >
                                        <span className="min-w-0">
                                            {c.category && <b className="mr-1">{c.category}.</b>}
                                            {c.title}
                                        </span>
                                        <span className="text-dgf-muted text-xs">{c.responsible ?? 'Responsable non renseigné'}</span>
                                        <span className={cn('text-xs', c.late ? 'text-dgf-danger font-semibold' : 'text-dgf-muted')}>
                                            {c.satisfiedOn
                                                ? `satisfaite le ${date(c.satisfiedOn)}`
                                                : c.dueOn
                                                  ? `échéance ${date(c.dueOn)}`
                                                  : 'Selon convention'}
                                        </span>
                                        <select
                                            aria-label={`Statut de la condition ${c.category ?? ''}`}
                                            disabled={!canUpdate}
                                            value={
                                                STATUS[c.status]
                                                    ? c.status === 'ouverte'
                                                        ? 'a_faire'
                                                        : c.status === 'levee'
                                                          ? 'satisfaite'
                                                          : c.status
                                                    : 'a_faire'
                                            }
                                            onChange={(e) => update(c, e.target.value)}
                                            className="border-dgf-line rounded-md border px-2 py-1 text-xs dark:bg-transparent"
                                        >
                                            {['a_faire', 'en_cours', 'satisfaite', 'non_applicable'].map((s) => (
                                                <option key={s} value={s}>
                                                    {STATUS[s]}
                                                </option>
                                            ))}
                                        </select>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                ))
            )}
        </ModulePage>
    );
}
