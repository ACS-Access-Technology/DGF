import { Btn, Field, Initials, SelectInput, StatTile, Tabs, TextInput } from '@/components/dgf/form';
import { DemoNotice, Empty, PageHead, Section, Tag } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date } from '@/lib/dgf';
import { router, useForm } from '@inertiajs/react';
import { CalendarOff, GraduationCap, IdCard, Network, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';

type Member = {
    id: number;
    registration: string;
    name: string;
    position: string;
    department: string;
    manager_id: number | null;
    hired_on: string | null;
    leave_balance: number;
    absent_today: boolean;
    assignments: { position: string; department: string; starts_on: string; ends_on: string | null }[];
    trainings: { title: string; year: number; kind: string }[];
};
type Leave = { id: number; kind: string; starts_on: string; ends_on: string; days: number; status: string; reason: string | null; decision_reason: string | null; staff: { id: number; name: string; department: string } };
type Props = { staff: Member[]; leaves: Leave[]; can: { create: boolean; update: boolean; validate: boolean } };
type TabKey = 'org' | 'staff' | 'leaves';

const KIND: Record<string, string> = { conge: 'Congé', permission: 'Permission', absence: 'Absence' };
const LSTATUS: Record<string, { label: string; tone: 'warn' | 'done' | 'danger' }> = { soumise: { label: 'À valider', tone: 'warn' }, validee: { label: 'Validée', tone: 'done' }, rejetee: { label: 'Rejetée', tone: 'danger' } };
const clean = (n: string) => n.replace(/\s*\(démonstration\)/u, '');

export default function Hr({ staff, leaves, can }: Props) {
    const [tab, setTab] = useState<TabKey>('org');
    return (
        <AppLayout breadcrumbs={[{ title: 'Ressources humaines', href: '/rh' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={IdCard} eyebrow="Module 13 · Ressources humaines (suivi interne DSEPPP)" title="Personnel de la DSEPPP" meta="Dossiers, organigramme, congés et absences, parcours et formations. Hors paie et gestion statutaire (CDC § 3.3)." />
                <DemoNotice />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile icon={Users} label="Agents" value={staff.length} note={`${new Set(staff.map((s) => s.department)).size} services`} />
                    <StatTile icon={CalendarOff} label="Absents aujourd’hui" value={staff.filter((s) => s.absent_today).length} note="congés et absences validés" tone="ink" />
                    <StatTile icon={CalendarOff} label="Demandes à valider" value={leaves.filter((l) => l.status === 'soumise').length} note="Directeur, Sous-directeur" tone={leaves.some((l) => l.status === 'soumise') ? 'alert' : 'green'} />
                    <StatTile icon={GraduationCap} label="Besoins de formation" value={staff.reduce((a, s) => a + s.trainings.filter((t) => t.kind === 'besoin').length, 0)} note="RH-05" tone="green" />
                </div>
                <Tabs<TabKey>
                    label="Rubriques"
                    value={tab}
                    onChange={setTab}
                    tabs={[
                        { key: 'org', label: 'Organigramme', icon: Network },
                        { key: 'staff', label: 'Dossiers du personnel', icon: Users, count: staff.length },
                        { key: 'leaves', label: 'Congés et absences', icon: CalendarOff, count: leaves.length },
                    ]}
                />
                {tab === 'org' && <OrgChart staff={staff} />}
                {tab === 'staff' && <StaffTab staff={staff} can={can} />}
                {tab === 'leaves' && <LeavesTab staff={staff} leaves={leaves} can={can} />}
            </div>
        </AppLayout>
    );
}

function OrgChart({ staff }: { staff: Member[] }) {
    const node = (m: Member, depth: number): React.ReactNode => {
        const reports = staff.filter((s) => s.manager_id === m.id);
        return (
            <li key={m.id} className="relative">
                <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-[#E8E7E3] bg-white p-3 shadow-[0_1px_2px_rgba(39,49,66,0.04)]">
                    <Initials name={clean(m.name)} tone={depth === 0 ? 'orange' : depth === 1 ? 'green' : 'ink'} />
                    <div className="min-w-0">
                        <p className="text-sm font-semibold break-words">{clean(m.name)}</p>
                        <p className="text-xs break-words text-dgf-muted">{m.position}</p>
                    </div>
                    {m.absent_today && <Tag tone="warn">Absent</Tag>}
                </div>
                {reports.length > 0 && <ul className="mt-2 ml-5 grid gap-2 border-l-2 border-dashed border-[#F2D3B4] pl-4">{reports.map((r) => node(r, depth + 1))}</ul>}
            </li>
        );
    };
    const roots = staff.filter((s) => !s.manager_id);
    return (
        <Section title="Organigramme dynamique" aside="RH-02 · calculé à partir des liens hiérarchiques">
            {roots.length === 0 ? <Empty>Aucun agent.</Empty> : <ul className="grid max-w-3xl gap-2">{roots.map((r) => node(r, 0))}</ul>}
        </Section>
    );
}

function StaffTab({ staff, can }: { staff: Member[]; can: Props['can'] }) {
    const [open, setOpen] = useState<number | null>(null);
    const add = useForm({ registration: '', name: '', position: '', department: '', manager_id: '', hired_on: '' });
    const move = useForm({ position: '', department: '', starts_on: '' });
    const training = useForm({ title: '', year: new Date().getFullYear(), kind: 'suivie' });
    return (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
            <Section title="Dossiers" aside="RH-01 · RH-04">
                <ul className="-my-1 divide-y divide-[#F1EFEA]">
                    {staff.map((m) => (
                        <li key={m.id} className="py-2.5">
                            <button type="button" onClick={() => setOpen(open === m.id ? null : m.id)} className="flex w-full min-w-0 items-center gap-3 text-left" aria-expanded={open === m.id}>
                                <Initials name={clean(m.name)} />
                                <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-semibold break-words">{clean(m.name)}</span>
                                    <span className="block text-xs break-words text-dgf-muted">
                                        {m.registration} · {m.position} · {m.department}
                                    </span>
                                </span>
                                <span className="shrink-0 text-xs text-dgf-muted">solde {m.leave_balance} j</span>
                            </button>
                            {open === m.id && (
                                <div className="mt-3 grid gap-4 rounded-2xl bg-[#FAF9F6] p-4 md:grid-cols-2">
                                    <div>
                                        <p className="mb-2 text-xs font-bold tracking-wide text-[#9C5118] uppercase">Parcours</p>
                                        <ol className="grid gap-1.5 border-l-2 border-[#F2D3B4] pl-3 text-sm">
                                            {m.assignments.map((a, i) => (
                                                <li key={i}>
                                                    <span className="font-medium">{a.position}</span> · {a.department}
                                                    <span className="block text-xs text-dgf-muted">
                                                        depuis le {date(a.starts_on)}
                                                        {a.ends_on && ` jusqu’au ${date(a.ends_on)}`}
                                                    </span>
                                                </li>
                                            ))}
                                        </ol>
                                        {can.update && (
                                            <form
                                                className="mt-3 grid gap-2"
                                                onSubmit={(e) => {
                                                    e.preventDefault();
                                                    move.post(`/rh/agents/${m.id}/affectation`, { preserveScroll: true, onSuccess: () => move.reset() });
                                                }}
                                            >
                                                <TextInput aria-label="Nouveau poste" placeholder="Nouveau poste" value={move.data.position} onChange={(e) => move.setData('position', e.target.value)} />
                                                <TextInput aria-label="Nouveau service" placeholder="Service" value={move.data.department} onChange={(e) => move.setData('department', e.target.value)} />
                                                <TextInput aria-label="Date d’effet" type="date" value={move.data.starts_on} onChange={(e) => move.setData('starts_on', e.target.value)} />
                                                <Btn type="submit" variant="secondary" busy={move.processing}>Nouvelle affectation</Btn>
                                            </form>
                                        )}
                                    </div>
                                    <div>
                                        <p className="mb-2 text-xs font-bold tracking-wide text-[#9C5118] uppercase">Formations</p>
                                        <ul className="grid gap-1 text-sm">
                                            {m.trainings.map((t, i) => (
                                                <li key={i} className="flex flex-wrap items-center gap-2">
                                                    <Tag tone={t.kind === 'besoin' ? 'warn' : 'done'}>{t.kind === 'besoin' ? 'Besoin' : 'Suivie'}</Tag>
                                                    <span className="break-words">{t.title}</span> <span className="text-xs text-dgf-muted">{t.year}</span>
                                                </li>
                                            ))}
                                        </ul>
                                        {can.update && (
                                            <form
                                                className="mt-3 grid gap-2"
                                                onSubmit={(e) => {
                                                    e.preventDefault();
                                                    training.post(`/rh/agents/${m.id}/formations`, { preserveScroll: true, onSuccess: () => training.reset('title') });
                                                }}
                                            >
                                                <TextInput aria-label="Intitulé de la formation" placeholder="Intitulé" value={training.data.title} onChange={(e) => training.setData('title', e.target.value)} />
                                                <div className="grid grid-cols-2 gap-2">
                                                    <TextInput aria-label="Année" type="number" value={training.data.year} onChange={(e) => training.setData('year', Number(e.target.value))} />
                                                    <SelectInput aria-label="Type" value={training.data.kind} onChange={(e) => training.setData('kind', e.target.value)}>
                                                        <option value="suivie">Suivie</option>
                                                        <option value="besoin">Besoin</option>
                                                    </SelectInput>
                                                </div>
                                                <Btn type="submit" variant="secondary" busy={training.processing}>Ajouter</Btn>
                                            </form>
                                        )}
                                    </div>
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            </Section>
            {can.create && (
                <Section title="Nouvel agent">
                    <form
                        className="grid gap-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            add.post('/rh/agents', { preserveScroll: true, onSuccess: () => add.reset() });
                        }}
                    >
                        <Field label="Matricule" error={add.errors.registration}>{(id) => <TextInput id={id} value={add.data.registration} onChange={(e) => add.setData('registration', e.target.value)} />}</Field>
                        <Field label="Nom et prénom" error={add.errors.name}>{(id) => <TextInput id={id} value={add.data.name} onChange={(e) => add.setData('name', e.target.value)} />}</Field>
                        <Field label="Poste" error={add.errors.position}>{(id) => <TextInput id={id} value={add.data.position} onChange={(e) => add.setData('position', e.target.value)} />}</Field>
                        <Field label="Service" error={add.errors.department}>{(id) => <TextInput id={id} value={add.data.department} onChange={(e) => add.setData('department', e.target.value)} />}</Field>
                        <Field label="Responsable hiérarchique">
                            {(id) => (
                                <SelectInput id={id} value={add.data.manager_id} onChange={(e) => add.setData('manager_id', e.target.value)}>
                                    <option value="">Aucun</option>
                                    {staff.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {clean(s.name)}
                                        </option>
                                    ))}
                                </SelectInput>
                            )}
                        </Field>
                        <Field label="Date de prise de service">{(id) => <TextInput id={id} type="date" value={add.data.hired_on} onChange={(e) => add.setData('hired_on', e.target.value)} />}</Field>
                        <Btn type="submit" icon={UserPlus} busy={add.processing}>Créer le dossier</Btn>
                    </form>
                </Section>
            )}
        </div>
    );
}

function LeavesTab({ staff, leaves, can }: { staff: Member[]; leaves: Leave[]; can: Props['can'] }) {
    const form = useForm({ staff_id: staff[0] ? String(staff[0].id) : '', kind: 'conge', starts_on: '', ends_on: '', reason: '' });
    const decide = (l: Leave, status: 'validee' | 'rejetee') => {
        const reason = status === 'rejetee' ? window.prompt('Motif du refus (obligatoire)') : null;
        if (status === 'rejetee' && !reason) return;
        router.post(`/rh/conges/${l.id}`, { status, reason }, { preserveScroll: true });
    };
    return (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
            <Section title="Demandes" aside="RH-03 · jours ouvrés">
                {leaves.length === 0 ? (
                    <Empty>Aucune demande.</Empty>
                ) : (
                    <ul className="-my-1 divide-y divide-[#F1EFEA]">
                        {leaves.map((l) => (
                            <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold break-words">
                                        {clean(l.staff.name)} · {KIND[l.kind]} · {l.days} j
                                    </p>
                                    <p className="text-xs break-words text-dgf-muted">
                                        du {date(l.starts_on)} au {date(l.ends_on)} · {l.staff.department}
                                        {l.decision_reason && ` · motif : ${l.decision_reason}`}
                                    </p>
                                </div>
                                {l.status === 'soumise' && can.validate ? (
                                    <span className="flex gap-1.5">
                                        <Btn variant="green" className="h-8 px-3 text-xs" onClick={() => decide(l, 'validee')}>Valider</Btn>
                                        <Btn variant="danger" className="h-8 px-3 text-xs" onClick={() => decide(l, 'rejetee')}>Refuser</Btn>
                                    </span>
                                ) : (
                                    <Tag tone={LSTATUS[l.status].tone}>{LSTATUS[l.status].label}</Tag>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </Section>
            {can.create && (
                <Section title="Nouvelle demande">
                    <form
                        className="grid gap-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post('/rh/conges', { preserveScroll: true, onSuccess: () => form.reset('starts_on', 'ends_on', 'reason') });
                        }}
                    >
                        <Field label="Agent" error={form.errors.staff_id}>
                            {(id) => (
                                <SelectInput id={id} value={form.data.staff_id} onChange={(e) => form.setData('staff_id', e.target.value)}>
                                    {staff.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {clean(s.name)} — solde {s.leave_balance} j
                                        </option>
                                    ))}
                                </SelectInput>
                            )}
                        </Field>
                        <Field label="Type">
                            {(id) => (
                                <SelectInput id={id} value={form.data.kind} onChange={(e) => form.setData('kind', e.target.value)}>
                                    {Object.entries(KIND).map(([k, v]) => (
                                        <option key={k} value={k}>
                                            {v}
                                        </option>
                                    ))}
                                </SelectInput>
                            )}
                        </Field>
                        <div className="grid grid-cols-2 gap-2">
                            <Field label="Du" error={form.errors.starts_on}>{(id) => <TextInput id={id} type="date" value={form.data.starts_on} onChange={(e) => form.setData('starts_on', e.target.value)} />}</Field>
                            <Field label="Au" error={form.errors.ends_on}>{(id) => <TextInput id={id} type="date" value={form.data.ends_on} onChange={(e) => form.setData('ends_on', e.target.value)} />}</Field>
                        </div>
                        <Field label="Motif">{(id) => <TextInput id={id} value={form.data.reason} onChange={(e) => form.setData('reason', e.target.value)} />}</Field>
                        <Btn type="submit" busy={form.processing}>Soumettre</Btn>
                    </form>
                </Section>
            )}
        </div>
    );
}
