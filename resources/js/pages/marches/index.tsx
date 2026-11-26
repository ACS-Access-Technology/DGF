import { ModuleTabs } from '@/components/dgf/module-tabs';
import { Btn, Field, SelectInput, StatTile, TextInput } from '@/components/dgf/form';
import { Empty, PageHead, Section, Tag } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, moneyShort } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import { AlarmClock, Briefcase, CheckCircle2, Gavel, Hourglass, Send, TriangleAlert, X } from 'lucide-react';
import { useState } from 'react';

type Ano = { id: number; authority: string; subject: string; requested_on: string; answered_on: string | null; decision: string | null; elapsed: number; target: number; late: boolean };
type Market = {
    id: number;
    reference: string;
    title: string;
    procedure: string;
    method: string | null;
    estimated: number;
    contract: number | null;
    contractor: string | null;
    stage: string;
    planned: Record<string, string>;
    actual: Record<string, string>;
    physical: number | null;
    blockage: string | null;
    project: { id: number; code: string; title: string };
    anos: Ano[];
};
type Props = {
    stages: Record<string, string>;
    markets: Market[];
    delays: Record<string, number | null>;
    anoStats: { pending: number; late: number; byAuthority: Record<string, number> };
    can: { create: boolean; update: boolean; validate: boolean };
};

const DECISION: Record<string, { label: string; tone: 'done' | 'danger' | 'warn' }> = {
    favorable: { label: 'Favorable', tone: 'done' },
    defavorable: { label: 'Défavorable', tone: 'danger' },
    reserve: { label: 'Avec réserves', tone: 'warn' },
};

export default function Markets({ stages, markets, delays, anoStats, can }: Props) {
    const [selected, setSelected] = useState<number | null>(null);
    const keys = Object.keys(stages);
    const current = markets.find((m) => m.id === selected) ?? null;
    const anos = markets.flatMap((m) => m.anos.map((a) => ({ ...a, market: m })));
    const maxDelay = Math.max(...Object.values(delays).map((v) => Math.abs(v ?? 0)), 1);

    return (
        <AppLayout breadcrumbs={[{ title: 'Marchés et ANO', href: '/marches' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={Gavel} eyebrow="Passation des marchés et ANO" title="Procédures de passation et ANO" meta="Délais de 41 jours (nationale) à 105 jours (PTF) : chaque étape est datée, chaque ANO est chronométré (cible 21 jours)." />
                <ModuleTabs module="marches" />

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile icon={Briefcase} label="Marchés suivis" value={markets.length} note={`${markets.filter((m) => m.procedure === 'ptf').length} procédures PTF · ${markets.filter((m) => m.procedure === 'nationale').length} nationales`} />
                    <StatTile icon={Gavel} label="Montant estimé" value={`${moneyShort(markets.reduce((a, m) => a + m.estimated, 0))}`} note="FCFA, tous marchés" tone="ink" />
                    <StatTile icon={Hourglass} label="ANO en attente" value={anoStats.pending} note={`${anoStats.late} au-delà du délai cible`} tone={anoStats.late ? 'alert' : 'green'} />
                    <StatTile icon={CheckCircle2} label="Marchés en exécution" value={markets.filter((m) => m.stage === 'execution').length} note="contrats notifiés" tone="green" />
                </div>

                <Section title="Avancement des procédures" aside="Cliquer un marché pour le détail">
                    <div className="-mx-1 overflow-x-auto pb-2">
                        <div className="grid min-w-[1100px] grid-cols-8 gap-2 px-1">
                            {keys.map((k, i) => {
                                const items = markets.filter((m) => m.stage === k);
                                return (
                                    <div key={k} className="flex flex-col gap-2">
                                        <div className={cn('rounded-xl px-3 py-2 text-xs font-bold', i === keys.length - 1 ? 'bg-dgf-green-soft text-dgf-green-ink' : 'bg-dgf-orange-soft text-[#9C5118]')}>
                                            <span className="mr-1 font-mono">{i + 1}</span> {stages[k]}
                                            <span className="float-right rounded-full bg-white/80 px-1.5 text-dgf-ink">{items.length}</span>
                                        </div>
                                        {items.map((m) => (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => setSelected(m.id)}
                                                className={cn('rounded-xl border bg-white p-2.5 text-left text-xs transition hover:-translate-y-0.5 hover:border-dgf-orange', selected === m.id ? 'border-dgf-orange ring-2 ring-dgf-orange/25' : 'border-[#E8E7E3]')}
                                            >
                                                <span className="block font-mono text-[0.65rem] text-dgf-muted">{m.reference}</span>
                                                <span className="line-clamp-2 font-semibold text-dgf-ink">{m.title.replace(/ — démonstration$/u, '')}</span>
                                                <span className="mt-1 flex items-center justify-between text-[0.68rem] text-dgf-muted">
                                                    {m.project.code}
                                                    <span className="font-semibold text-[#9C5118]">{moneyShort(m.estimated)}</span>
                                                </span>
                                                {m.anos.some((a) => a.late) && (
                                                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-dgf-danger-soft px-1.5 py-0.5 text-[0.62rem] font-bold text-dgf-danger">
                                                        <AlarmClock className="size-3" /> ANO en retard
                                                    </span>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </Section>

                {current && <MarketDetail market={current} stages={stages} can={can} onClose={() => setSelected(null)} />}

                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                    <Section title="Goulots d’étranglement" aside="écart moyen réel − prévu, en jours">
                        <ul className="grid gap-2.5">
                            {keys.slice(0, -1).map((k) => {
                                const v = delays[k];
                                return (
                                    <li key={k} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm">
                                        <span className="truncate text-dgf-ink">{stages[k]}</span>
                                        <span className="h-2.5 rounded-full bg-[#F1EFEA]">
                                            {v !== null && <span className={cn('block h-full rounded-full', v > 10 ? 'bg-gradient-to-r from-[#F97066] to-[#B42318]' : v > 0 ? 'bg-gradient-to-r from-[#E98735] to-[#D9772A]' : 'bg-dgf-green')} style={{ width: `${(Math.abs(v) / maxDelay) * 100}%` }} />}
                                        </span>
                                        <span className={cn('dgf-num text-right text-xs font-bold', v !== null && v > 10 ? 'text-dgf-danger' : 'text-dgf-ink')}>{v === null ? '—' : `${v > 0 ? '+' : ''}${String(v).replace('.', ',')} j`}</span>
                                    </li>
                                );
                            })}
                        </ul>
                        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#F1EFEA] pt-3 text-xs text-dgf-muted">
                            Délai moyen de réponse aux ANO :
                            {Object.entries(anoStats.byAuthority).map(([a, v]) => (
                                <Tag key={a} tone="neutral">
                                    {a} {String(v).replace('.', ',')} j
                                </Tag>
                            ))}
                        </div>
                    </Section>

                    <Section title="Avis de non-objection" aside="PTF 21 j · DGMP 5 j">
                        {anos.length === 0 ? (
                            <Empty>Aucun ANO demandé.</Empty>
                        ) : (
                            <ul className="-my-1 divide-y divide-[#F1EFEA]">
                                {[...anos].sort((a, b) => Number(!!a.answered_on) - Number(!!b.answered_on) || b.elapsed - a.elapsed).map((a) => (
                                    <li key={a.id} className="grid gap-1.5 py-2.5">
                                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                                            <p className="min-w-0 flex-1 text-sm font-medium break-words">
                                                <span className={cn('mr-2 rounded-md px-1.5 py-0.5 text-[0.62rem] font-bold', a.authority === 'PTF' ? 'bg-[#273142] text-white' : 'bg-dgf-green-soft text-dgf-green-ink')}>{a.authority}</span>
                                                {a.subject} · <span className="font-mono text-xs text-dgf-muted">{a.market.reference}</span>
                                            </p>
                                            {a.answered_on ? (
                                                <Tag tone={DECISION[a.decision ?? '']?.tone ?? 'neutral'}>{DECISION[a.decision ?? '']?.label ?? a.decision}</Tag>
                                            ) : can.validate ? (
                                                <span className="flex gap-1">
                                                    <Btn variant="green" className="h-7 px-2.5 text-xs" onClick={() => router.post(`/ano/${a.id}/reponse`, { decision: 'favorable' }, { preserveScroll: true })}>
                                                        Favorable
                                                    </Btn>
                                                    <Btn variant="danger" className="h-7 px-2.5 text-xs" onClick={() => router.post(`/ano/${a.id}/reponse`, { decision: 'defavorable' }, { preserveScroll: true })}>
                                                        Défavorable
                                                    </Btn>
                                                </span>
                                            ) : (
                                                <Tag tone={a.late ? 'danger' : 'warn'}>{a.late ? 'En retard' : 'En attente'}</Tag>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-3">
                                            <span className="relative h-2 rounded-full bg-[#F1EFEA]">
                                                <span className={cn('absolute inset-y-0 left-0 rounded-full', a.late ? 'bg-dgf-danger' : a.answered_on ? 'bg-dgf-green' : 'bg-dgf-orange')} style={{ width: `${Math.min(a.elapsed / (a.target * 1.6), 1) * 100}%` }} />
                                                <span aria-hidden className="absolute -top-1 bottom-[-4px] w-0.5 bg-[#273142]/60" style={{ left: `${(1 / 1.6) * 100}%` }} title="Délai cible" />
                                            </span>
                                            <span className="dgf-num text-xs text-dgf-muted">
                                                {a.elapsed} j / {a.target} j · demandé le {date(a.requested_on)}
                                            </span>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Section>
                </div>
            </div>
        </AppLayout>
    );
}

function MarketDetail({ market: m, stages, can, onClose }: { market: Market; stages: Record<string, string>; can: Props['can']; onClose: () => void }) {
    const keys = Object.keys(stages);
    const reach = keys.indexOf(m.stage);
    const advance = useForm({ date: new Date().toISOString().slice(0, 10) });
    const ano = useForm({ authority: m.procedure === 'ptf' ? 'PTF' : 'DGMP', subject: '', target_days: 21 });
    return (
        <Section title={`${m.reference} · ${m.title.replace(/ — démonstration$/u, '')}`} aside={<button type="button" onClick={onClose} aria-label="Fermer le détail" className="p-1.5 hover:bg-dgf-orange-wash"><X className="size-4" /></button>}>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <div>
                    <p className="mb-3 text-sm text-dgf-muted">
                        {m.project.code} · procédure {m.procedure === 'ptf' ? 'PTF' : 'nationale'} {m.method ? `(${m.method})` : ''} · estimé {moneyShort(m.estimated)} FCFA
                        {m.contractor && ` · titulaire ${m.contractor}`}
                    </p>
                    <ol className="grid gap-2">
                        {keys.map((k, i) => {
                            const planned = m.planned[k];
                            const actual = m.actual[k];
                            const gap = planned && actual ? Math.round((new Date(actual).getTime() - new Date(planned).getTime()) / 86400000) : null;
                            return (
                                <li key={k} className="grid grid-cols-[1.5rem_minmax(0,9rem)_minmax(0,1fr)] items-center gap-3 text-sm">
                                    <span className={cn('flex size-6 items-center justify-center rounded-full text-[0.65rem] font-bold', i < reach ? 'bg-dgf-green text-white' : i === reach ? 'bg-dgf-orange text-dgf-ink' : 'bg-[#F1EFEA] text-dgf-muted')}>{i + 1}</span>
                                    <span className={cn('truncate', i === reach && 'font-bold')}>{stages[k]}</span>
                                    <span className="flex flex-wrap gap-x-3 text-xs text-dgf-muted">
                                        prévu {date(planned)}
                                        {actual && <span className="text-dgf-ink">· réel {date(actual)}</span>}
                                        {gap !== null && <span className={cn('font-bold', gap > 10 ? 'text-dgf-danger' : gap > 0 ? 'text-[#9C5118]' : 'text-dgf-green-ink')}>{gap > 0 ? `+${gap}` : gap} j</span>}
                                    </span>
                                </li>
                            );
                        })}
                    </ol>
                    {m.blockage && (
                        <p className="mt-3 flex gap-2 rounded-xl bg-dgf-danger-soft p-3 text-sm text-dgf-danger">
                            <TriangleAlert className="mt-0.5 size-4 shrink-0" /> {m.blockage}
                        </p>
                    )}
                </div>
                {can.update && (
                    <div className="grid content-start gap-4">
                        {reach < keys.length - 1 && (
                            <form
                                className="grid gap-2 rounded-2xl border border-[#E8E7E3] p-4"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    advance.post(`/marches/${m.id}/avancer`, { preserveScroll: true });
                                }}
                            >
                                <p className="text-sm font-semibold">Étape « {stages[m.stage]} » franchie</p>
                                <Field label="Date réelle" error={advance.errors.date}>{(id) => <TextInput id={id} type="date" value={advance.data.date} onChange={(e) => advance.setData('date', e.target.value)} />}</Field>
                                <Btn type="submit" busy={advance.processing}>Passer à « {stages[keys[reach + 1]]} »</Btn>
                            </form>
                        )}
                        <form
                            className="grid gap-2 rounded-2xl border border-[#E8E7E3] p-4"
                            onSubmit={(e) => {
                                e.preventDefault();
                                ano.post(`/marches/${m.id}/ano`, { preserveScroll: true, onSuccess: () => ano.reset('subject') });
                            }}
                        >
                            <p className="text-sm font-semibold">Demander un ANO</p>
                            <div className="grid grid-cols-2 gap-2">
                                <Field label="Autorité">
                                    {(id) => (
                                        <SelectInput id={id} value={ano.data.authority} onChange={(e) => ano.setData('authority', e.target.value)}>
                                            <option value="DGMP">DGMP</option>
                                            <option value="PTF">PTF</option>
                                        </SelectInput>
                                    )}
                                </Field>
                                <Field label="Délai cible (j)">{(id) => <TextInput id={id} type="number" min={1} value={ano.data.target_days} onChange={(e) => ano.setData('target_days', Number(e.target.value))} />}</Field>
                            </div>
                            <Field label="Objet" error={ano.errors.subject}>{(id) => <TextInput id={id} value={ano.data.subject} onChange={(e) => ano.setData('subject', e.target.value)} placeholder="ANO sur le rapport d’évaluation…" />}</Field>
                            <Btn type="submit" variant="green" icon={Send} busy={ano.processing}>
                                Envoyer la demande
                            </Btn>
                        </form>
                    </div>
                )}
            </div>
        </Section>
    );
}
