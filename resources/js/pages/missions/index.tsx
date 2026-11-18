import { Btn, Field, SelectInput, StatTile, Tabs, TextInput } from '@/components/dgf/form';
import { DemoNotice, Empty, PageHead, Section, Tag } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, money, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import { CalendarRange, CheckCircle2, ClipboardCheck, ListChecks, MapPin, PlaneTakeoff, Plus, Send, Stamp, Users } from 'lucide-react';
import { useState } from 'react';

type Mission = {
    id: number;
    order_number: string | null;
    object: string;
    kind: string;
    location: string;
    starts_on: string;
    ends_on: string;
    status: string;
    budget: number;
    actual: number | null;
    report: string | null;
    projects: { id: number; code: string; title: string }[];
    participants: string[];
    requester: string | null;
};
type Reco = { id: number; label: string; source: string; responsible: string | null; priority: string; due_on: string | null; status: string; evidence: string | null; late: boolean; project: { id: number; code: string }; mission: string | null };
type Props = {
    statuses: Record<string, string>;
    missions: Mission[];
    recommendations: Reco[];
    rate: number | null;
    projects: { id: number; code: string; title: string }[];
    users: { id: number; name: string }[];
    can: { create: boolean; update: boolean; validate: boolean };
};
type TabKey = 'missions' | 'recos' | 'new';

const TONE: Record<string, 'neutral' | 'progress' | 'active' | 'done' | 'danger' | 'warn'> = { planifiee: 'neutral', soumise: 'warn', validee: 'progress', en_cours: 'active', realisee: 'done', annulee: 'danger' };
const KIND: Record<string, string> = { appui: 'Appui', supervision: 'Supervision', revue: 'Revue', terrain: 'Terrain' };
const RECO: Record<string, string> = { non_demarree: 'Non démarrée', en_cours: 'En cours', realisee: 'Réalisée', abandonnee: 'Abandonnée' };

export default function Missions(props: Props) {
    const { missions, recommendations, rate, can } = props;
    const [tab, setTab] = useState<TabKey>('missions');
    const budget = missions.reduce((a, m) => a + m.budget, 0);
    const spent = missions.reduce((a, m) => a + (m.actual ?? 0), 0);

    return (
        <AppLayout breadcrumbs={[{ title: 'Missions', href: '/missions' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={PlaneTakeoff} eyebrow="Module 08 · Missions, supervision et recommandations" title="Missions et recommandations" meta="Ordres de mission validés électroniquement, rapports normalisés, recommandations suivies jusqu’à leur mise en œuvre." />
                <DemoNotice />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile icon={CalendarRange} label="Missions" value={missions.length} note={`${missions.filter((m) => ['validee', 'en_cours'].includes(m.status)).length} validées ou en cours`} />
                    <StatTile icon={Stamp} label="Ordres à valider" value={missions.filter((m) => m.status === 'soumise').length} note="DG, Directeur, Sous-directeur" tone="ink" />
                    <StatTile icon={ListChecks} label="Recommandations mises en œuvre" value={rate === null ? '—' : pct(rate)} note={`indicateur 7 · ${recommendations.filter((r) => r.late).length} en retard`} tone="green" />
                    <StatTile icon={CheckCircle2} label="Coût réalisé / prévu" value={budget ? pct((spent / budget) * 100) : '—'} note={`${moneyShort(spent)} sur ${moneyShort(budget)} FCFA (MIS-11)`} tone="orange" />
                </div>

                <Tabs<TabKey>
                    label="Rubriques"
                    value={tab}
                    onChange={setTab}
                    tabs={[
                        { key: 'missions', label: 'Calendrier des missions', icon: CalendarRange, count: missions.length },
                        { key: 'recos', label: 'Recommandations', icon: ClipboardCheck, count: recommendations.length },
                        ...(can.create ? [{ key: 'new' as TabKey, label: 'Nouvelle mission', icon: Plus }] : []),
                    ]}
                />

                {tab === 'missions' && (missions.length ? <Timeline {...props} /> : <Empty>Aucune mission.</Empty>)}
                {tab === 'recos' && <Recommendations recommendations={recommendations} can={can} />}
                {tab === 'new' && <NewMission {...props} onDone={() => setTab('missions')} />}
            </div>
        </AppLayout>
    );
}

function Timeline({ missions, statuses, can }: Props) {
    const [closing, setClosing] = useState<number | null>(null);
    const close = useForm({ report: '', actual_cost_xof: '' });
    return (
        <ol className="relative grid gap-4 border-l-2 border-[#E8E7E3] pl-6">
            {missions.map((m) => (
                <li key={m.id} className="relative">
                    <span aria-hidden className={cn('absolute top-5 -left-[2.05rem] size-4 rounded-full ring-4 ring-[#F8F7F4]', m.status === 'realisee' ? 'bg-dgf-green' : m.status === 'soumise' ? 'bg-[#C9A227]' : 'bg-dgf-orange')} />
                    <article className="dgf-panel grid gap-3 p-5 md:grid-cols-[minmax(0,1fr)_auto]">
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <Tag tone={TONE[m.status] ?? 'neutral'}>{statuses[m.status] ?? m.status}</Tag>
                                <span className="rounded-full bg-[#F1EFEA] px-2 py-0.5 text-[0.7rem] font-semibold text-[#4A5363]">{KIND[m.kind] ?? m.kind}</span>
                                {m.order_number && <span className="font-mono text-xs text-dgf-muted">{m.order_number}</span>}
                            </div>
                            <p className="mt-1.5 font-semibold text-dgf-ink">{m.object}</p>
                            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-dgf-muted">
                                <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" /> {m.location}</span>
                                <span className="inline-flex items-center gap-1"><CalendarRange className="size-3.5" /> {date(m.starts_on)} → {date(m.ends_on)}</span>
                                <span className="inline-flex items-center gap-1"><Users className="size-3.5" /> {m.participants.map((p) => p.replace(/\s*\(démonstration\)/u, '')).join(', ') || '—'}</span>
                            </p>
                            <p className="mt-1 text-xs text-dgf-muted">
                                Projets : {m.projects.map((p) => p.code).join(', ') || '—'} · budget {money(m.budget)}
                                {m.actual !== null && ` · réalisé ${money(m.actual)}`}
                            </p>
                            {m.report && <p className="mt-2 rounded-xl bg-[#FAF9F6] p-3 text-sm text-[#4A5363]">{m.report}</p>}
                            {closing === m.id && (
                                <form
                                    className="mt-3 grid gap-2 rounded-2xl border border-[#E8E7E3] p-3"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        close.post(`/missions/${m.id}/cloture`, { preserveScroll: true, onSuccess: () => setClosing(null) });
                                    }}
                                >
                                    <Field label="Rapport de mission (MIS-04)" error={close.errors.report}>{(id) => <textarea id={id} rows={3} value={close.data.report} onChange={(e) => close.setData('report', e.target.value)} className="w-full rounded-xl border border-[#E3E1DC] bg-[#FAF9F6] p-3 text-sm outline-none focus:border-dgf-orange" />}</Field>
                                    <Field label="Coût réel (FCFA)" error={close.errors.actual_cost_xof}>{(id) => <TextInput id={id} inputMode="numeric" value={close.data.actual_cost_xof} onChange={(e) => close.setData('actual_cost_xof', e.target.value)} />}</Field>
                                    <Btn type="submit" variant="green" busy={close.processing}>Clôturer la mission</Btn>
                                </form>
                            )}
                        </div>
                        <div className="flex flex-wrap content-start gap-2 md:w-48 md:flex-col">
                            {m.status === 'planifiee' && can.create && (
                                <Btn icon={Send} onClick={() => router.post(`/missions/${m.id}/soumettre`, {}, { preserveScroll: true })}>Générer l’ordre</Btn>
                            )}
                            {m.status === 'soumise' && can.validate && (
                                <>
                                    <Btn variant="green" icon={Stamp} onClick={() => router.post(`/missions/${m.id}/decision`, { decision: 'valider' }, { preserveScroll: true })}>Valider l’ordre</Btn>
                                    <Btn
                                        variant="danger"
                                        onClick={() => {
                                            const reason = window.prompt('Motif du retour (obligatoire)');
                                            if (reason) router.post(`/missions/${m.id}/decision`, { decision: 'retourner', reason }, { preserveScroll: true });
                                        }}
                                    >
                                        Retourner
                                    </Btn>
                                </>
                            )}
                            {['validee', 'en_cours'].includes(m.status) && can.update && closing !== m.id && (
                                <Btn variant="secondary" onClick={() => setClosing(m.id)}>Déposer le rapport</Btn>
                            )}
                        </div>
                    </article>
                </li>
            ))}
        </ol>
    );
}

function Recommendations({ recommendations, can }: { recommendations: Reco[]; can: Props['can'] }) {
    const update = (r: Reco, status: string) => {
        const evidence = status === 'realisee' ? window.prompt('Preuve de mise en œuvre (référence du document, constat…)') : r.evidence;
        if (status === 'realisee' && !evidence) return;
        router.post(`/recommandations/${r.id}`, { status, evidence }, { preserveScroll: true });
    };
    if (!recommendations.length) return <Empty>Aucune recommandation.</Empty>;
    return (
        <Section title="Suivi des recommandations" aside="MIS-06 à MIS-09">
            <div className="-mx-5 -my-5 overflow-x-auto">
                <table className="w-full min-w-[860px] text-sm">
                    <thead>
                        <tr className="border-b border-[#E8E7E3] bg-[#FAF9F6] text-left text-[0.68rem] tracking-wide text-dgf-muted uppercase">
                            <th className="px-5 py-2.5">Recommandation</th>
                            <th className="px-3 py-2.5">Source</th>
                            <th className="px-3 py-2.5">Échéance</th>
                            <th className="px-5 py-2.5">Mise en œuvre</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFEA]">
                        {recommendations.map((r) => (
                            <tr key={r.id} className={cn(r.late && 'bg-dgf-danger-soft/40')}>
                                <td className="max-w-md px-5 py-2.5">
                                    <p className="font-medium">{r.label.replace(/ — démonstration$/u, '')}</p>
                                    <p className="text-xs text-dgf-muted">
                                        {r.project.code}
                                        {r.responsible && ` · ${r.responsible}`}
                                        {r.priority === 'haute' && <span className="ml-1 font-semibold text-dgf-danger">· priorité haute</span>}
                                        {r.evidence && ` · preuve : ${r.evidence}`}
                                    </p>
                                </td>
                                <td className="px-3 py-2.5 text-xs">
                                    {r.source}
                                    {r.mission && <span className="block text-dgf-muted">{r.mission.replace(/ — démonstration$/u, '')}</span>}
                                </td>
                                <td className={cn('dgf-num px-3 py-2.5 text-xs whitespace-nowrap', r.late ? 'font-bold text-dgf-danger' : 'text-dgf-muted')}>{date(r.due_on)}{r.late && ' · en retard'}</td>
                                <td className="px-5 py-2.5">
                                    {can.update ? (
                                        <SelectInput aria-label="Statut de mise en œuvre" value={r.status} onChange={(e) => update(r, e.target.value)} className="h-8 w-40 text-xs">
                                            {Object.entries(RECO).map(([k, v]) => (
                                                <option key={k} value={k}>
                                                    {v}
                                                </option>
                                            ))}
                                        </SelectInput>
                                    ) : (
                                        <Tag tone={r.status === 'realisee' ? 'done' : r.status === 'en_cours' ? 'active' : 'neutral'}>{RECO[r.status]}</Tag>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Section>
    );
}

function NewMission({ projects, users, onDone }: Props & { onDone: () => void }) {
    const form = useForm({ object: '', kind: 'supervision', location: '', starts_on: '', ends_on: '', budget_xof: '', project_ids: [] as number[], participant_ids: [] as number[] });
    const toggle = (key: 'project_ids' | 'participant_ids', id: number) => form.setData(key, form.data[key].includes(id) ? form.data[key].filter((x) => x !== id) : [...form.data[key], id]);
    return (
        <Section title="Demande de mission" aside="MIS-01">
            <form
                className="grid gap-4 lg:grid-cols-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/missions', { preserveScroll: true, onSuccess: onDone });
                }}
            >
                <div className="grid content-start gap-3">
                    <Field label="Objet" error={form.errors.object}>{(id) => <TextInput id={id} value={form.data.object} onChange={(e) => form.setData('object', e.target.value)} />}</Field>
                    <div className="grid grid-cols-2 gap-3">
                        <Field label="Type">
                            {(id) => (
                                <SelectInput id={id} value={form.data.kind} onChange={(e) => form.setData('kind', e.target.value)}>
                                    {Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                </SelectInput>
                            )}
                        </Field>
                        <Field label="Lieu" error={form.errors.location}>{(id) => <TextInput id={id} value={form.data.location} onChange={(e) => form.setData('location', e.target.value)} />}</Field>
                        <Field label="Début" error={form.errors.starts_on}>{(id) => <TextInput id={id} type="date" value={form.data.starts_on} onChange={(e) => form.setData('starts_on', e.target.value)} />}</Field>
                        <Field label="Fin" error={form.errors.ends_on}>{(id) => <TextInput id={id} type="date" value={form.data.ends_on} onChange={(e) => form.setData('ends_on', e.target.value)} />}</Field>
                    </div>
                    <Field label="Budget prévisionnel (FCFA)" error={form.errors.budget_xof}>{(id) => <TextInput id={id} inputMode="numeric" value={form.data.budget_xof} onChange={(e) => form.setData('budget_xof', e.target.value)} />}</Field>
                </div>
                <div className="grid content-start gap-3">
                    <p className="text-[0.78rem] font-semibold text-[#4A5363]">Projets concernés</p>
                    <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                        {projects.map((p) => (
                            <button type="button" key={p.id} onClick={() => toggle('project_ids', p.id)} className={cn('px-2.5 py-1 font-mono text-xs', form.data.project_ids.includes(p.id) ? 'bg-dgf-orange text-dgf-ink' : 'bg-[#F1EFEA] text-[#4A5363]')} aria-pressed={form.data.project_ids.includes(p.id)}>
                                {p.code}
                            </button>
                        ))}
                    </div>
                    <p className="text-[0.78rem] font-semibold text-[#4A5363]">Participants</p>
                    <div className="flex flex-wrap gap-1.5">
                        {users.map((u) => (
                            <button type="button" key={u.id} onClick={() => toggle('participant_ids', u.id)} className={cn('px-2.5 py-1 text-xs', form.data.participant_ids.includes(u.id) ? 'bg-[#27865B] text-white' : 'bg-[#F1EFEA] text-[#4A5363]')} aria-pressed={form.data.participant_ids.includes(u.id)}>
                                {u.name.replace(/\s*\(démonstration\)/u, '')}
                            </button>
                        ))}
                    </div>
                    <Btn type="submit" busy={form.processing} icon={Plus} className="mt-2">Enregistrer la mission</Btn>
                </div>
            </form>
        </Section>
    );
}
