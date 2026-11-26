import { ModuleTabs } from '@/components/dgf/module-tabs';
import { Btn, StatTile, Tabs } from '@/components/dgf/form';
import { CountUp } from '@/components/dgf/count-up';
import { Empty, PageHead, Section, Tag } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, money, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { router, usePage } from '@inertiajs/react';
import { CheckSquare, Clock, Landmark, ReceiptText, Send, Square, TriangleAlert, Wallet } from 'lucide-react';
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
};
type Counterpart = { project: { id: number; code: string; title: string }; months: { month: number; need: number; budgeted: number; mobilized: number }[]; need: number; budgeted: number; mobilized: number };
type Props = { exemptions: Exemption[]; delays: Record<string, number>; year: number; counterpart: Counterpart[]; can: { update: boolean; validate: boolean } };

const STATUS: Record<Exemption['status'], { label: string; tone: 'neutral' | 'warn' | 'done' | 'danger' }> = {
    constitution: { label: 'Dossier en constitution', tone: 'neutral' },
    instruction: { label: 'En instruction', tone: 'warn' },
    approuve: { label: 'Arrêté obtenu', tone: 'done' },
    rejete: { label: 'Rejeté', tone: 'danger' },
};
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export default function Exemptions({ exemptions, delays, year, counterpart, can }: Props) {
    const [tab, setTab] = useState<'exo' | 'cp'>('exo');
    const errors = usePage().props.errors as Record<string, string>;
    const need = counterpart.reduce((a, c) => a + c.need, 0);
    const mobilized = counterpart.reduce((a, c) => a + c.mobilized, 0);

    return (
        <AppLayout breadcrumbs={[{ title: 'Exonérations et contrepartie', href: '/exonerations' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={ReceiptText} eyebrow="Exonérations" title="Exonérations et contrepartie" meta="Procédures d’exonération tracées pièce par pièce ; besoins de contrepartie rapprochés des dotations." />
                <ModuleTabs module="financement" />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile icon={ReceiptText} label="Dossiers d’exonération" value={exemptions.length} note={`${exemptions.filter((e) => e.status === 'instruction').length} en instruction`} />
                    <StatTile icon={Clock} label="Hors délai" value={exemptions.filter((e) => e.late).length} note="au-delà du délai maximal" tone={exemptions.some((e) => e.late) ? 'alert' : 'green'} />
                    <StatTile icon={Wallet} label={`Besoins de contrepartie ${year}`} value={moneyShort(need)} note="FCFA, issus des PTBA" tone="ink" />
                    <StatTile icon={Landmark} label="Contrepartie mobilisée" value={need ? pct((mobilized / need) * 100) : '—'} note={`${moneyShort(mobilized)} FCFA`} tone="green" />
                </div>

                <Tabs<'exo' | 'cp'>
                    label="Rubriques"
                    value={tab}
                    onChange={setTab}
                    tabs={[
                        { key: 'exo', label: 'Dossiers d’exonération', icon: ReceiptText, count: exemptions.length },
                        { key: 'cp', label: 'Contrepartie de l’État', icon: Landmark, count: counterpart.length },
                    ]}
                />

                {tab === 'exo' && (
                    <>
                        {errors.checklist && <p className="rounded-xl bg-dgf-danger-soft p-3 text-sm font-medium text-dgf-danger">{errors.checklist}</p>}
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {exemptions.map((e) => {
                                const done = e.checklist.filter((c) => c.done).length;
                                return (
                                    <article key={e.id} className="dgf-panel flex flex-col gap-3 p-5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <p className="font-mono text-xs text-dgf-muted">{e.reference} · {e.project.code}</p>
                                                <p className="font-semibold">Exonération {e.nature} · {e.administration}</p>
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
                                                            className="flex w-full items-center gap-2 px-1 py-0.5 text-left text-sm enabled:hover:bg-dgf-orange-wash disabled:cursor-default"
                                                        >
                                                            {c.done ? <CheckSquare className="size-4 shrink-0 text-dgf-green" /> : <Square className="size-4 shrink-0 text-[#D6D3CC]" />}
                                                            <span className={cn(c.done ? 'text-dgf-ink' : 'text-dgf-muted')}>{c.label}</span>
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                        {e.submitted_on && (
                                            <div>
                                                <div className="mb-1 flex justify-between text-xs text-dgf-muted">
                                                    <span>Transmis le {date(e.submitted_on)}</span>
                                                    <span className={cn('font-bold', e.late ? 'text-dgf-danger' : 'text-dgf-ink')}>
                                                        {e.elapsed} j / {e.max_days} j max
                                                    </span>
                                                </div>
                                                <span className="block h-2 rounded-full bg-[#F1EFEA]">
                                                    <span className={cn('block h-full rounded-full', e.late ? 'bg-dgf-danger' : e.decided_on ? 'bg-dgf-green' : 'bg-dgf-orange')} style={{ width: `${Math.min((e.elapsed ?? 0) / e.max_days, 1) * 100}%` }} />
                                                </span>
                                            </div>
                                        )}
                                        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[#F1EFEA] pt-3">
                                            {e.status === 'constitution' && can.update && (
                                                <Btn icon={Send} className="flex-1" disabled={!e.complete} title={e.complete ? undefined : 'Pièces manquantes'} onClick={() => router.post(`/exonerations/${e.id}/transmettre`, {}, { preserveScroll: true })}>
                                                    Transmettre
                                                </Btn>
                                            )}
                                            {e.status === 'instruction' && can.validate && (
                                                <>
                                                    <Btn variant="green" className="flex-1" onClick={() => router.post(`/exonerations/${e.id}/decision`, { status: 'approuve' }, { preserveScroll: true })}>
                                                        Arrêté obtenu
                                                    </Btn>
                                                    <Btn variant="danger" className="flex-1" onClick={() => router.post(`/exonerations/${e.id}/decision`, { status: 'rejete' }, { preserveScroll: true })}>
                                                        Rejet
                                                    </Btn>
                                                </>
                                            )}
                                            {e.late && (
                                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-dgf-danger">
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
                                            <p className="text-xs font-semibold text-dgf-muted">{a}</p>
                                            <p className="dgf-num font-serif text-2xl font-bold"><CountUp value={`${String(v).replace('.', ',')} j`} /></p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Section>
                    </>
                )}

                {tab === 'cp' && (
                    <div className="grid gap-4 lg:grid-cols-2">
                        {counterpart.length === 0 && <Empty>Aucun besoin de contrepartie saisi pour {year}.</Empty>}
                        {counterpart.map((c) => {
                            const gap = c.need - c.mobilized;
                            const max = Math.max(...c.months.map((m) => m.need), 1);
                            return (
                                <Section key={c.project.id} title={`${c.project.code} · contrepartie ${year}`} aside={gap > c.need * 0.25 ? <span className="font-semibold text-dgf-danger">écart {pct((gap / c.need) * 100)}</span> : undefined}>
                                    <div className="mb-4 grid grid-cols-3 gap-3 text-center">
                                        {[
                                            ['Besoin (PTBA)', c.need, 'text-dgf-ink'],
                                            ['Inscrit au budget', c.budgeted, 'text-[#9C5118]'],
                                            ['Mobilisé', c.mobilized, 'text-dgf-green-ink'],
                                        ].map(([label, v, cls]) => (
                                            <div key={label as string} className="rounded-xl bg-[#FAF9F6] p-2">
                                                <p className="text-[0.68rem] font-semibold text-dgf-muted uppercase">{label}</p>
                                                <p className={cn('dgf-num font-serif text-lg font-bold', cls as string)}><CountUp value={moneyShort(v as number)} /></p>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="flex h-28 items-end gap-1.5" role="img" aria-label="Besoin, inscription et mobilisation par mois">
                                        {c.months.map((m) => (
                                            <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5" title={`${MONTHS[m.month - 1]} : besoin ${money(m.need)}, inscrit ${money(m.budgeted)}, mobilisé ${money(m.mobilized)}`}>
                                                <div className="flex h-full w-full items-end gap-0.5">
                                                    <span className="flex-1 rounded-t-sm bg-[#E3E1DC]" style={{ height: `${(m.need / max) * 100}%` }} />
                                                    <span className="flex-1 rounded-t-sm bg-gradient-to-t from-[#D9772A] to-[#E98735]" style={{ height: `${(m.budgeted / max) * 100}%` }} />
                                                    <span className="flex-1 rounded-t-sm bg-dgf-green" style={{ height: `${(m.mobilized / max) * 100}%` }} />
                                                </div>
                                                <span className="text-[0.6rem] text-dgf-muted">{MONTHS[m.month - 1]}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <p className="mt-2 flex flex-wrap gap-3 text-xs text-dgf-muted">
                                        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-[#E3E1DC]" /> Besoin</span>
                                        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-dgf-orange" /> Inscrit</span>
                                        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-dgf-green" /> Mobilisé</span>
                                    </p>
                                </Section>
                            );
                        })}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
