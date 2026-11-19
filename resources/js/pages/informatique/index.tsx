import { Btn, Field, SelectInput, StatTile, Tabs, TextInput } from '@/components/dgf/form';
import { DemoNotice, Empty, PageHead, Section, Tag } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import { Headset, Laptop, LifeBuoy, Plus, Star, Timer } from 'lucide-react';
import { useState } from 'react';

type Ticket = {
    id: number;
    number: string;
    category: string;
    priority: string;
    subject: string;
    description: string;
    status: string;
    requester: string | null;
    requester_id: number;
    technician: string | null;
    equipment: string | null;
    created_at: string;
    resolved_at: string | null;
    satisfaction: number | null;
    events: { action: string; note: string | null; user: string | null; at: string }[];
};
type Equipment = { id: number; tag: string; kind: string; model: string; status: string; assigned_user_id: number | null; assignee?: { name: string } | null };
type Props = {
    tickets: Ticket[];
    stats: { open: number; avgHours: number | null; byCategory: Record<string, number>; satisfaction: number | null };
    equipment: Equipment[];
    technicians: { id: number; name: string }[];
    users: { id: number; name: string }[];
    can: { create: boolean; process: boolean };
};
type TabKey = 'tickets' | 'new' | 'equipment';

const STATUS: Record<string, { label: string; tone: 'neutral' | 'warn' | 'active' | 'done' }> = {
    nouveau: { label: 'Nouveau', tone: 'warn' },
    affecte: { label: 'Affecté', tone: 'neutral' },
    en_cours: { label: 'En cours', tone: 'active' },
    resolu: { label: 'Résolu', tone: 'done' },
    clos: { label: 'Clos', tone: 'done' },
};
const PRIO: Record<string, string> = { basse: 'Basse', normale: 'Normale', haute: 'Haute', critique: 'Critique' };
const CAT: Record<string, string> = { incident: 'Incident', demande: 'Demande', plateforme: 'Plateforme DGF', materiel: 'Matériel', reseau: 'Réseau' };
const EQS: Record<string, string> = { en_service: 'En service', en_panne: 'En panne', stock: 'En stock', reforme: 'Réformé' };
const clean = (n: string | null) => (n ?? '—').replace(/\s*\(démonstration\)/u, '');

export default function ItSupport({ tickets, stats, equipment, technicians, users, can }: Props) {
    const [tab, setTab] = useState<TabKey>('tickets');
    return (
        <AppLayout breadcrumbs={[{ title: 'Support informatique', href: '/informatique' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={Headset}
                    eyebrow="Module 15 · Gestion informatique"
                    title="Support et parc informatique"
                    meta={can.process ? 'Vue technicien : tous les tickets, affectation, traitement et parc.' : 'Déclarez un incident ou une demande ; le traitement est assuré par les techniciens.'}
                />
                <DemoNotice />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile icon={LifeBuoy} label="Tickets ouverts" value={stats.open} note={`${tickets.length} au total`} />
                    <StatTile icon={Timer} label="Délai moyen de résolution" value={stats.avgHours === null ? '—' : `${String(stats.avgHours).replace('.', ',')} h`} note="INF-04" tone="ink" />
                    <StatTile icon={Star} label="Satisfaction" value={stats.satisfaction === null ? '—' : `${stats.satisfaction.toFixed(1).replace('.', ',')} / 5`} note="à la clôture (INF-02)" tone="green" />
                    <StatTile icon={Laptop} label={can.process ? 'Équipements' : 'Mes équipements'} value={equipment.length} note={`${equipment.filter((e) => e.status === 'en_panne').length} en panne`} />
                </div>
                <Tabs<TabKey>
                    label="Rubriques"
                    value={tab}
                    onChange={setTab}
                    tabs={[
                        { key: 'tickets', label: can.process ? 'Tous les tickets' : 'Mes tickets', icon: LifeBuoy, count: tickets.length },
                        ...(can.create ? [{ key: 'new' as TabKey, label: 'Nouveau ticket', icon: Plus }] : []),
                        { key: 'equipment', label: 'Parc', icon: Laptop, count: equipment.length },
                    ]}
                />
                {tab === 'tickets' && <Tickets tickets={tickets} technicians={technicians} can={can} stats={stats} />}
                {tab === 'new' && <NewTicket equipment={equipment} onDone={() => setTab('tickets')} />}
                {tab === 'equipment' && <Park equipment={equipment} users={users} can={can} />}
            </div>
        </AppLayout>
    );
}

function Tickets({ tickets, technicians, can, stats }: { tickets: Ticket[]; technicians: Props['technicians']; can: Props['can']; stats: Props['stats'] }) {
    const [open, setOpen] = useState<number | null>(null);
    const [q, setQ] = useState('');
    const [status, setStatus] = useState('');
    const shown = tickets.filter((t) => (!status || t.status === status) && `${t.number} ${t.subject} ${t.requester}`.toLowerCase().includes(q.toLowerCase()));
    const move = (t: Ticket, next: string, technician_id?: number) => {
        const note = next === 'resolu' ? window.prompt('Solution apportée (obligatoire)') : undefined;
        if (next === 'resolu' && !note) return;
        router.post(`/informatique/tickets/${t.id}`, { status: next, technician_id, note }, { preserveScroll: true });
    };
    return (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,280px)]">
            <Section
                title="Tickets"
                aside={
                    <span className="flex flex-wrap gap-2">
                        <TextInput aria-label="Rechercher un ticket" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} className="h-8 w-40 text-xs" />
                        <SelectInput aria-label="Filtrer par statut" value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 w-32 text-xs">
                            <option value="">Tous statuts</option>
                            {Object.entries(STATUS).map(([k, v]) => (
                                <option key={k} value={k}>
                                    {v.label}
                                </option>
                            ))}
                        </SelectInput>
                    </span>
                }
            >
                {shown.length === 0 ? (
                    <Empty>Aucun ticket.</Empty>
                ) : (
                    <ul className="-my-1 divide-y divide-[#F1EFEA]">
                        {shown.map((t) => (
                            <li key={t.id} className="py-2.5">
                                <button type="button" onClick={() => setOpen(open === t.id ? null : t.id)} aria-expanded={open === t.id} className="flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-left">
                                    <span className={cn('size-2 shrink-0 rounded-full', t.priority === 'critique' ? 'bg-dgf-danger' : t.priority === 'haute' ? 'bg-[#E98735]' : 'bg-[#D6D3CC]')} aria-hidden />
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm font-semibold break-words">{t.subject}</span>
                                        <span className="block text-xs break-words text-dgf-muted">
                                            {t.number} · {CAT[t.category]} · priorité {PRIO[t.priority].toLowerCase()} · {clean(t.requester)}
                                            {t.equipment && ` · ${t.equipment}`}
                                        </span>
                                    </span>
                                    <Tag tone={STATUS[t.status].tone}>{STATUS[t.status].label}</Tag>
                                </button>
                                {open === t.id && (
                                    <div className="mt-3 grid gap-3 rounded-2xl bg-[#FAF9F6] p-4">
                                        <p className="text-sm break-words">{t.description}</p>
                                        <ol className="grid gap-1 border-l-2 border-[#F2D3B4] pl-3 text-xs">
                                            {t.events.map((e, i) => (
                                                <li key={i} className="break-words">
                                                    <b>{STATUS[e.action]?.label ?? e.action}</b> · {clean(e.user)} · {new Date(e.at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                                                    {e.note && <span className="block text-dgf-muted">{e.note}</span>}
                                                </li>
                                            ))}
                                        </ol>
                                        {can.process && !['clos'].includes(t.status) && (
                                            <div className="flex flex-wrap gap-2">
                                                {t.status === 'nouveau' && (
                                                    <SelectInput aria-label="Affecter à un technicien" defaultValue="" onChange={(e) => e.target.value && move(t, 'affecte', Number(e.target.value))} className="h-9 w-56 text-xs">
                                                        <option value="">Affecter à…</option>
                                                        {technicians.map((u) => (
                                                            <option key={u.id} value={u.id}>
                                                                {clean(u.name)}
                                                            </option>
                                                        ))}
                                                    </SelectInput>
                                                )}
                                                {['nouveau', 'affecte'].includes(t.status) && <Btn variant="secondary" className="h-9" onClick={() => move(t, 'en_cours')}>Prendre en charge</Btn>}
                                                {t.status === 'en_cours' && <Btn variant="green" className="h-9" onClick={() => move(t, 'resolu')}>Marquer résolu</Btn>}
                                                {t.status === 'resolu' && <Btn variant="secondary" className="h-9" onClick={() => move(t, 'clos')}>Clore</Btn>}
                                            </div>
                                        )}
                                        {!can.process && t.status === 'resolu' && t.satisfaction === null && (
                                            <div className="flex flex-wrap items-center gap-1 text-sm">
                                                Votre satisfaction :
                                                {[1, 2, 3, 4, 5].map((n) => (
                                                    <button key={n} type="button" aria-label={`${n} sur 5`} onClick={() => router.post(`/informatique/tickets/${t.id}/evaluation`, { satisfaction: n }, { preserveScroll: true })} className="p-1 text-[#E98735] hover:scale-110">
                                                        <Star className="size-5" />
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </Section>
            <Section title="Par catégorie" aside="INF-04">
                <ul className="grid gap-2">
                    {Object.entries(CAT).map(([k, label]) => {
                        const n = stats.byCategory[k] ?? 0;
                        const max = Math.max(...Object.values(stats.byCategory), 1);
                        return (
                            <li key={k} className="grid gap-1 text-sm">
                                <span className="flex justify-between gap-2">
                                    <span className="break-words">{label}</span>
                                    <b className="dgf-num">{n}</b>
                                </span>
                                <span className="h-2 rounded-full bg-[#F1EFEA]">
                                    <span className="block h-full rounded-full bg-[#E98735]" style={{ width: `${(n / max) * 100}%` }} />
                                </span>
                            </li>
                        );
                    })}
                </ul>
            </Section>
        </div>
    );
}

function NewTicket({ equipment, onDone }: { equipment: Equipment[]; onDone: () => void }) {
    const form = useForm({ category: 'incident', priority: 'normale', subject: '', description: '', equipment_id: '' });
    return (
        <Section title="Déclarer un incident ou une demande" aside="INF-01">
            <form
                className="grid gap-3 lg:grid-cols-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/informatique/tickets', { preserveScroll: true, onSuccess: onDone });
                }}
            >
                <div className="grid content-start gap-3">
                    <Field label="Objet" error={form.errors.subject}>{(id) => <TextInput id={id} value={form.data.subject} onChange={(e) => form.setData('subject', e.target.value)} />}</Field>
                    <div className="grid grid-cols-2 gap-2">
                        <Field label="Catégorie">
                            {(id) => (
                                <SelectInput id={id} value={form.data.category} onChange={(e) => form.setData('category', e.target.value)}>
                                    {Object.entries(CAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                </SelectInput>
                            )}
                        </Field>
                        <Field label="Priorité">
                            {(id) => (
                                <SelectInput id={id} value={form.data.priority} onChange={(e) => form.setData('priority', e.target.value)}>
                                    {Object.entries(PRIO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                </SelectInput>
                            )}
                        </Field>
                    </div>
                    <Field label="Équipement concerné">
                        {(id) => (
                            <SelectInput id={id} value={form.data.equipment_id} onChange={(e) => form.setData('equipment_id', e.target.value)}>
                                <option value="">Aucun</option>
                                {equipment.map((q) => <option key={q.id} value={q.id}>{q.tag} · {q.model}</option>)}
                            </SelectInput>
                        )}
                    </Field>
                </div>
                <div className="grid content-start gap-3">
                    <Field label="Description" error={form.errors.description}>
                        {(id) => <textarea id={id} rows={6} value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} className="w-full rounded-xl border border-[#E3E1DC] bg-[#FAF9F6] p-3 text-sm outline-none focus:border-[#E98735]" />}
                    </Field>
                    <Btn type="submit" icon={Plus} busy={form.processing}>Créer le ticket</Btn>
                </div>
            </form>
        </Section>
    );
}

function Park({ equipment, users, can }: { equipment: Equipment[]; users: Props['users']; can: Props['can'] }) {
    if (!equipment.length) return <Empty>Aucun équipement.</Empty>;
    return (
        <Section title="Inventaire du parc" aside="INF-03">
            <div className="-mx-5 -my-5 overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                    <thead>
                        <tr className="border-b border-[#E8E7E3] bg-[#FAF9F6] text-left text-[0.68rem] tracking-wide text-dgf-muted uppercase">
                            <th className="px-5 py-2.5">Équipement</th>
                            <th className="px-3 py-2.5">Affecté à</th>
                            <th className="px-5 py-2.5">État</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFEA]">
                        {equipment.map((q) => (
                            <tr key={q.id}>
                                <td className="px-5 py-2">
                                    <span className="font-mono text-xs font-bold">{q.tag}</span> <span className="break-words text-dgf-muted">{q.model}</span>
                                </td>
                                <td className="px-3 py-2">
                                    {can.process ? (
                                        <SelectInput aria-label={`Affectation de ${q.tag}`} value={q.assigned_user_id ?? ''} onChange={(e) => router.post(`/informatique/equipements/${q.id}`, { assigned_user_id: e.target.value || null, status: q.status }, { preserveScroll: true })} className="h-8 text-xs">
                                            <option value="">Non affecté</option>
                                            {users.map((u) => <option key={u.id} value={u.id}>{clean(u.name)}</option>)}
                                        </SelectInput>
                                    ) : (
                                        clean(q.assignee?.name ?? 'Vous')
                                    )}
                                </td>
                                <td className="px-5 py-2">
                                    {can.process ? (
                                        <SelectInput aria-label={`État de ${q.tag}`} value={q.status} onChange={(e) => router.post(`/informatique/equipements/${q.id}`, { assigned_user_id: q.assigned_user_id, status: e.target.value }, { preserveScroll: true })} className="h-8 text-xs">
                                            {Object.entries(EQS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                        </SelectInput>
                                    ) : (
                                        <Tag tone={q.status === 'en_panne' ? 'danger' : 'neutral'}>{EQS[q.status]}</Tag>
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
