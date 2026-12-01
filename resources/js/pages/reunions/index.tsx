import { promptDialog } from '@/components/dgf/ask';
import { Btn, Field, SelectInput, StatTile, TextInput } from '@/components/dgf/form';
import { Empty, PageHead, Section, Tag } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import { CalendarClock, CheckCircle2, ClipboardList, Gavel, MapPin, Plus, QrCode, Users } from 'lucide-react';
import { useState } from 'react';

type Decision = { id: number; label: string; responsible: string | null; due_on: string | null; status: string; late: boolean };
type Meeting = {
    id: number;
    body: string;
    title: string;
    starts_at: string;
    room: string | null;
    agenda: string | null;
    minutes: string | null;
    status: string;
    token: string;
    project: { id: number; code: string; title: string } | null;
    decisions: Decision[];
    attendees: { name: string; organization: string | null; method: string; signed_at: string | null }[];
};
type Props = { bodies: Record<string, string>; meetings: Meeting[]; projects: { id: number; code: string }[]; can: { create: boolean; update: boolean } };

const STATUS: Record<string, { label: string; tone: 'neutral' | 'warn' | 'active' | 'done' }> = {
    planifiee: { label: 'Planifiée', tone: 'neutral' },
    convoquee: { label: 'Convocations envoyées', tone: 'warn' },
    tenue: { label: 'Tenue', tone: 'active' },
    cloturee: { label: 'Clôturée', tone: 'done' },
};
const DSTATUS: Record<string, string> = { a_faire: 'À faire', en_cours: 'En cours', realisee: 'Réalisée' };
const dt = (iso: string) => new Date(iso);

export default function Meetings({ bodies, meetings, projects, can }: Props) {
    const now = Date.now();
    const upcoming = meetings.filter((m) => dt(m.starts_at).getTime() >= now);
    const past = meetings.filter((m) => dt(m.starts_at).getTime() < now).reverse();
    const [selected, setSelected] = useState<number | null>(upcoming[0]?.id ?? past[0]?.id ?? null);
    const current = meetings.find((m) => m.id === selected) ?? null;
    const decisions = meetings.flatMap((m) => m.decisions);

    return (
        <AppLayout breadcrumbs={[{ title: 'Réunions', href: '/reunions' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={CalendarClock} title="Instances et décisions" meta="Comités techniques et de pilotage, revues de portefeuille, journées nationales : convocations, comptes rendus et suivi des décisions." />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile icon={CalendarClock} label="Réunions à venir" value={upcoming.length} note={upcoming[0] ? `prochaine le ${date(upcoming[0].starts_at)}` : 'aucune'} />
                    <StatTile icon={Gavel} label="Décisions suivies" value={decisions.length} note={`${decisions.filter((d) => d.status === 'realisee').length} réalisées`} tone="green" />
                    <StatTile icon={ClipboardList} label="Décisions en retard" value={decisions.filter((d) => d.late).length} note="échéance dépassée" tone={decisions.some((d) => d.late) ? 'alert' : 'green'} />
                    <StatTile icon={Users} label="Émargements" value={meetings.reduce((a, m) => a + m.attendees.length, 0)} note="feuilles de présence numériques" tone="ink" />
                </div>

                <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
                    <div className="flex min-w-0 flex-col gap-4">
                        <Agenda title="À venir" items={upcoming} bodies={bodies} selected={selected} onSelect={setSelected} />
                        <Agenda title="Passées" items={past} bodies={bodies} selected={selected} onSelect={setSelected} />
                        {can.create && <NewMeeting bodies={bodies} projects={projects} />}
                    </div>
                    {current ? <Detail meeting={current} bodies={bodies} can={can} /> : <Empty>Sélectionnez une réunion.</Empty>}
                </div>
            </div>
        </AppLayout>
    );
}

function Agenda({ title, items, bodies, selected, onSelect }: { title: string; items: Meeting[]; bodies: Record<string, string>; selected: number | null; onSelect: (id: number) => void }) {
    return (
        <Section title={title} aside={`${items.length}`}>
            {items.length === 0 ? (
                <Empty>Aucune réunion.</Empty>
            ) : (
                <ul className="-my-1 grid gap-2">
                    {items.map((m) => {
                        const d = dt(m.starts_at);
                        return (
                            <li key={m.id}>
                                <button type="button" onClick={() => onSelect(m.id)} className={cn('flex w-full min-w-0 items-center gap-3 rounded-2xl border p-2.5 text-left transition', selected === m.id ? 'border-dgf-orange bg-dgf-orange-wash' : 'border-transparent hover:bg-[#FAF9F6]')}>
                                    <span className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-[#FFF1E5] py-1 text-[#9C5118]">
                                        <span className="text-[0.6rem] font-semibold uppercase">{d.toLocaleDateString('fr-FR', { month: 'short' })}</span>
                                        <span className="font-serif text-lg leading-none font-bold">{d.getDate()}</span>
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="line-clamp-2 text-sm leading-snug font-semibold break-words" title={m.title}>{m.title.replace(/ — édition de démonstration$/u, '')}</span>
                                        <span className="block text-xs break-words text-dgf-muted">
                                            {bodies[m.body]} · {d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Section>
    );
}

function Detail({ meeting: m, bodies, can }: { meeting: Meeting; bodies: Record<string, string>; can: Props['can'] }) {
    const decision = useForm({ label: '', responsible: '', due_on: '' });
    const checkin = `${window.location.origin}/presences/emargement/${m.token}`;
    const setStatus = async (status: string) => {
        const minutes =
            status === 'cloturee'
                ? await promptDialog({ title: 'Clôturer la réunion', message: m.title, label: 'Compte rendu', required: true, defaultValue: m.minutes ?? '', confirmLabel: 'Clôturer' })
                : undefined;
        if (status === 'cloturee' && !minutes) return;
        router.post(`/reunions/${m.id}/statut`, { status, minutes }, { preserveScroll: true });
    };
    return (
        <div className="flex flex-col gap-5">
            <Section title={bodies[m.body]} aside={<Tag tone={STATUS[m.status]?.tone ?? 'neutral'}>{STATUS[m.status]?.label ?? m.status}</Tag>}>
                <p className="font-serif text-xl font-bold">{m.title}</p>
                <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-dgf-muted">
                    <span className="inline-flex items-center gap-1"><CalendarClock className="size-3.5" /> {dt(m.starts_at).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })}</span>
                    {m.room && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" /> {m.room}</span>}
                    {m.project && <span className="font-mono">{m.project.code}</span>}
                </p>
                {m.agenda && (
                    <div className="mt-4 rounded-2xl bg-[#FAF9F6] p-4">
                        <p className="mb-1 text-xs font-bold tracking-wide text-[#9C5118] uppercase">Ordre du jour</p>
                        <p className="text-sm whitespace-pre-line text-[#4A5363]">{m.agenda}</p>
                    </div>
                )}
                {m.minutes && (
                    <div className="mt-3 rounded-2xl border border-[#CFE6D9] bg-dgf-green-soft p-4 text-sm text-dgf-green-ink">
                        <p className="mb-1 text-xs font-bold tracking-wide uppercase">Compte rendu</p>
                        {m.minutes}
                    </div>
                )}
                {can.update && m.status !== 'cloturee' && (
                    <div className="mt-4 flex flex-wrap gap-2">
                        {m.status === 'planifiee' && <Btn onClick={() => setStatus('convoquee')}>Envoyer les convocations</Btn>}
                        {m.status === 'convoquee' && <Btn variant="secondary" onClick={() => setStatus('tenue')}>Marquer comme tenue</Btn>}
                        {['convoquee', 'tenue'].includes(m.status) && <Btn variant="green" icon={CheckCircle2} onClick={() => setStatus('cloturee')}>Clôturer avec compte rendu</Btn>}
                    </div>
                )}
            </Section>

            <Section title="Décisions et engagements">
                {m.decisions.length === 0 ? (
                    <Empty>Aucune décision enregistrée.</Empty>
                ) : (
                    <ul className="-my-1 divide-y divide-[#F1EFEA]">
                        {m.decisions.map((d) => (
                            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium">{d.label.replace(/ — démonstration$/u, '')}</p>
                                    <p className={cn('text-xs', d.late ? 'font-semibold text-dgf-danger' : 'text-dgf-muted')}>
                                        {d.responsible ?? '—'} · échéance {date(d.due_on)}
                                        {d.late && ' · en retard'}
                                    </p>
                                </div>
                                {can.update ? (
                                    <SelectInput aria-label="Statut de la décision" value={d.status} onChange={(e) => router.post(`/decisions/${d.id}`, { status: e.target.value }, { preserveScroll: true })} className="h-8 w-32 text-xs">
                                        {Object.entries(DSTATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                    </SelectInput>
                                ) : (
                                    <Tag tone={d.status === 'realisee' ? 'done' : 'neutral'}>{DSTATUS[d.status]}</Tag>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
                {can.update && (
                    <form
                        className="mt-4 grid gap-2 border-t border-[#F1EFEA] pt-4 sm:grid-cols-2 2xl:grid-cols-[minmax(0,1fr)_10rem_9.5rem_auto] 2xl:items-end"
                        onSubmit={(e) => {
                            e.preventDefault();
                            decision.post(`/reunions/${m.id}/decisions`, { preserveScroll: true, onSuccess: () => decision.reset() });
                        }}
                    >
                        <Field label="Décision" error={decision.errors.label}>{(id) => <TextInput id={id} value={decision.data.label} onChange={(e) => decision.setData('label', e.target.value)} />}</Field>
                        <Field label="Responsable">{(id) => <TextInput id={id} value={decision.data.responsible} onChange={(e) => decision.setData('responsible', e.target.value)} />}</Field>
                        <Field label="Échéance">{(id) => <TextInput id={id} type="date" value={decision.data.due_on} onChange={(e) => decision.setData('due_on', e.target.value)} />}</Field>
                        <Btn type="submit" icon={Plus} busy={decision.processing}>Ajouter</Btn>
                    </form>
                )}
            </Section>

            <Section title="Feuille de présence" aside={`${m.attendees.length} émargement(s) · module 12`}>
                <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_14rem]">
                    {m.attendees.length === 0 ? (
                        <Empty>Aucun émargement pour l’instant.</Empty>
                    ) : (
                        <ul className="grid gap-1.5 sm:grid-cols-2">
                            {m.attendees.map((a) => (
                                <li key={a.name} className="flex items-center justify-between gap-2 rounded-xl border border-[#F1EFEA] px-3 py-2 text-sm">
                                    <span className="min-w-0">
                                        <span className="block truncate font-medium">{a.name}</span>
                                        <span className="block text-xs text-dgf-muted">{a.organization}</span>
                                    </span>
                                    <span className={cn('rounded-full px-2 py-0.5 text-[0.65rem] font-bold', a.method === 'qr' ? 'bg-[#273142] text-white' : 'bg-dgf-green-soft text-dgf-green-ink')}>{a.method === 'qr' ? 'QR' : 'compte'}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    <div className="rounded-2xl bg-gradient-to-br from-[#FFF6EE] to-[#FFEBDA] p-4 text-center">
                        <QrCode className="mx-auto size-10 text-[#9C5118]" />
                        <p className="mt-2 text-xs font-semibold text-[#4A5363]">Émargement par lien ou QR code (PRE-02)</p>
                        <a href={checkin} className="dgf-link mt-1 block truncate text-[0.68rem]" title={checkin}>
                            Ouvrir le lien d’émargement
                        </a>
                    </div>
                </div>
            </Section>
        </div>
    );
}

function NewMeeting({ bodies, projects }: { bodies: Record<string, string>; projects: Props['projects'] }) {
    const form = useForm({ body: 'reunion', title: '', starts_at: '', room: '', project_id: '', agenda: '' });
    return (
        <Section title="Planifier une réunion">
            <form
                className="grid gap-3"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/reunions', { preserveScroll: true, onSuccess: () => form.reset() });
                }}
            >
                <Field label="Instance">
                    {(id) => (
                        <SelectInput id={id} value={form.data.body} onChange={(e) => form.setData('body', e.target.value)}>
                            {Object.entries(bodies).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </SelectInput>
                    )}
                </Field>
                <Field label="Intitulé" error={form.errors.title}>{(id) => <TextInput id={id} value={form.data.title} onChange={(e) => form.setData('title', e.target.value)} />}</Field>
                <div className="grid grid-cols-2 gap-2">
                    <Field label="Date et heure" error={form.errors.starts_at}>{(id) => <TextInput id={id} type="datetime-local" value={form.data.starts_at} onChange={(e) => form.setData('starts_at', e.target.value)} />}</Field>
                    <Field label="Salle">{(id) => <TextInput id={id} value={form.data.room} onChange={(e) => form.setData('room', e.target.value)} />}</Field>
                </div>
                <Field label="Projet (facultatif)">
                    {(id) => (
                        <SelectInput id={id} value={form.data.project_id} onChange={(e) => form.setData('project_id', e.target.value)}>
                            <option value="">Portefeuille</option>
                            {projects.map((p) => <option key={p.id} value={p.id}>{p.code}</option>)}
                        </SelectInput>
                    )}
                </Field>
                <Btn type="submit" icon={Plus} busy={form.processing}>Planifier</Btn>
            </form>
        </Section>
    );
}
