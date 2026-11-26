import { CountUp } from '@/components/dgf/count-up';
import { Btn, StatTile } from '@/components/dgf/form';
import { ModulePage } from '@/components/dgf/module-page';
import { Empty, Section, Tag } from '@/components/dgf/registre';
import { date, money, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router, usePage } from '@inertiajs/react';
import { CheckSquare, Clock, Landmark, ReceiptText, Send, Square, TriangleAlert, Wallet } from 'lucide-react';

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
    can: { update: boolean; validate: boolean };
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

export default function Exemptions({ exemptions, delays, year, counterpart, can }: Props) {
    const errors = usePage().props.errors as Record<string, string>;
    const need = counterpart.reduce((a, c) => a + c.need, 0);
    const budgeted = counterpart.reduce((a, c) => a + c.budgeted, 0);
    const mobilized = counterpart.reduce((a, c) => a + c.mobilized, 0);

    return (
        <ModulePage
            module="exonerations"
            title="Exonérations et contrepartie de l’État"
            tab="Dossiers d’exonération"
            meta="Procédures d’exonération tracées pièce par pièce ; besoins de contrepartie rapprochés des dotations."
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
                {errors.checklist && <p className="bg-dgf-danger-soft text-dgf-danger rounded-xl p-3 text-sm font-medium">{errors.checklist}</p>}
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {exemptions.map((e) => {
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
                                    <Tag tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Tag>
                                </div>
                                <div>
                                    <div className="mb-1.5 flex items-center justify-between text-xs">
                                        <span className="font-semibold text-[#4A5363]">Pièces requises</span>
                                        <span className={cn('font-bold', e.complete ? 'text-dgf-green-ink' : 'text-[#9C5118]')}>
                                            {done}/{e.checklist.length}
                                        </span>
                                    </div>
                                    <ul className="grid gap-1">
                                        {e.checklist.map((c, i) => (
                                            <li key={i}>
                                                <button
                                                    type="button"
                                                    disabled={!can.update || e.status !== 'constitution'}
                                                    onClick={() => router.post(`/exonerations/${e.id}/piece`, { index: i }, { preserveScroll: true })}
                                                    className="enabled:hover:bg-dgf-orange-wash flex w-full items-center gap-2 px-1 py-0.5 text-left text-sm disabled:cursor-default"
                                                >
                                                    {c.done ? (
                                                        <CheckSquare className="text-dgf-green size-4 shrink-0" />
                                                    ) : (
                                                        <Square className="size-4 shrink-0 text-[#D6D3CC]" />
                                                    )}
                                                    <span className={cn(c.done ? 'text-dgf-ink' : 'text-dgf-muted')}>{c.label}</span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                                {e.submitted_on && (
                                    <div>
                                        <div className="text-dgf-muted mb-1 flex justify-between gap-2 text-xs">
                                            <span>Transmis le {date(e.submitted_on)}</span>
                                            <span
                                                className={cn(
                                                    'font-bold',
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
                                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[#F1EFEA] pt-3">
                                    {e.status === 'constitution' && can.update && (
                                        <Btn
                                            icon={Send}
                                            className="flex-1"
                                            disabled={!e.complete}
                                            title={e.complete ? undefined : 'Pièces manquantes'}
                                            onClick={() => router.post(`/exonerations/${e.id}/transmettre`, {}, { preserveScroll: true })}
                                        >
                                            Transmettre
                                        </Btn>
                                    )}
                                    {e.status === 'instruction' && can.validate && (
                                        <>
                                            <Btn
                                                variant="green"
                                                className="flex-1"
                                                onClick={() =>
                                                    router.post(`/exonerations/${e.id}/decision`, { status: 'approuve' }, { preserveScroll: true })
                                                }
                                            >
                                                Arrêté obtenu
                                            </Btn>
                                            <Btn
                                                variant="danger"
                                                className="flex-1"
                                                onClick={() =>
                                                    router.post(`/exonerations/${e.id}/decision`, { status: 'rejete' }, { preserveScroll: true })
                                                }
                                            >
                                                Rejet
                                            </Btn>
                                        </>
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
