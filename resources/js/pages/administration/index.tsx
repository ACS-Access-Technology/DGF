import { Empty, PageHead, Section, Tag } from '@/components/dgf/registre';
import { btnLink, Btn, Field, Initials, SelectInput, StatTile, Tabs, TextInput } from '@/components/dgf/form';
import AppLayout from '@/layouts/app-layout';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import {
    Activity,
    ArrowRight,
    BadgeCheck,
    Ban,
    CircleDollarSign,
    Database,
    FileDown,
    GitBranch,
    Inbox,
    Megaphone,
    PlugZap,
    ScrollText,
    ShieldCheck,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

type Assignment = { id: number; role_code: string; scope_type: string; scope_id: number | null; starts_on: string | null; ends_on: string | null };
type Account = { id: number; name: string; email: string; status: 'active' | 'suspended' | 'disabled'; is_demo: boolean; two_factor_confirmed_at: string | null; assignments: Assignment[] };
type AccessReq = { id: number; name: string; email: string; role_code: string; scope_type: string; motivation: string | null; status: string; decision_reason: string | null; created_at: string };
type Referential = { id: number; type: string; code: string; label: string; valid_from: string | null; valid_to: string | null };
type Rate = { id: number; currency_code: string; rate: string; effective_on: string };
type Job = { id: number; name: string; status: string; message: string | null; ran_at: string };
type Workflow = { id: number; name: string; module: string; steps: { id: number; position: number; role_code: string; target_days: number }[] };
type Props = {
    users: Account[];
    roles: Record<string, { name: string; two_factor: boolean }>;
    requests: AccessReq[];
    referentials: Referential[];
    types: Record<string, string>;
    rates: Rate[];
    jobs: Job[];
    workflows: Workflow[];
    interfaces: { name: string; status: string }[];
    announcement: { title: string; body: string } | null;
    canManage: boolean;
};
type TabKey = 'overview' | 'users' | 'requests' | 'referentials' | 'rates' | 'circuits' | 'announcement';

const STATUS: Record<Account['status'], { label: string; cls: string }> = {
    active: { label: 'Actif', cls: 'bg-dgf-green-soft text-dgf-green-ink' },
    suspended: { label: 'Suspendu', cls: 'bg-dgf-warn-soft text-dgf-warn' },
    disabled: { label: 'Désactivé', cls: 'bg-[#F1EFEA] text-dgf-muted' },
};
const SCOPES: Record<string, string> = { global: 'Global', project: 'Projet', donor: 'Bailleur', sector: 'Secteur', ministry: 'Ministère' };
const EXTERNAL = ['ugp', 'acteur_depense', 'dgmp', 'ministere', 'ptf'];

export default function Admin(props: Props) {
    const { users, requests, referentials, rates, workflows, canManage } = props;
    const [tab, setTab] = useState<TabKey>('overview');
    const pending = requests.filter((r) => r.status === 'pending');

    return (
        <AppLayout breadcrumbs={[{ title: 'Administration', href: '/administration' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={ShieldCheck}
                    eyebrow="Module 01 · Administration, sécurité et paramétrage"
                    title="Administration de la plateforme"
                    meta="Comptes et habilitations, référentiels, circuits, supervision. L’administrateur ne valide aucune donnée métier."
                    actions={
                        <>
                            <a href="/administration/habilitations.csv" className={btnLink('secondary')}>
                                <FileDown className="size-4" /> Revue des habilitations
                            </a>
                            <a href="/administration/audit" className={btnLink('green')}>
                                <ScrollText className="size-4" /> Journal d’audit
                            </a>
                        </>
                    }
                />

                <Tabs<TabKey>
                    label="Rubriques d’administration"
                    value={tab}
                    onChange={setTab}
                    tabs={[
                        { key: 'overview', label: 'Vue d’ensemble', icon: Activity },
                        { key: 'users', label: 'Comptes', icon: Users, count: users.length },
                        { key: 'requests', label: 'Demandes d’accès', icon: Inbox, count: pending.length },
                        { key: 'referentials', label: 'Référentiels', icon: Database, count: referentials.length },
                        { key: 'rates', label: 'Taux de change', icon: CircleDollarSign },
                        { key: 'circuits', label: 'Circuits et supervision', icon: GitBranch, count: workflows.length },
                        { key: 'announcement', label: 'Annonce', icon: Megaphone },
                    ]}
                />

                {tab === 'overview' && <Overview {...props} pending={pending} go={setTab} />}
                {tab === 'users' && <UsersTab {...props} />}
                {tab === 'requests' && <RequestsTab requests={requests} roles={props.roles} canManage={canManage} />}
                {tab === 'referentials' && <ReferentialsTab {...props} />}
                {tab === 'rates' && <RatesTab rates={rates} canManage={canManage} />}
                {tab === 'circuits' && <CircuitsTab {...props} />}
                {tab === 'announcement' && <AnnouncementTab announcement={props.announcement} canManage={canManage} />}
            </div>
        </AppLayout>
    );
}

/* ------------------------------------------------------------------ Overview */

function Overview({ users, roles, referentials, types, interfaces, jobs, pending, go }: Props & { pending: AccessReq[]; go: (t: TabKey) => void }) {
    const active = users.filter((u) => u.status === 'active').length;
    const external = users.filter((u) => u.assignments.some((a) => EXTERNAL.includes(a.role_code))).length;
    const twoFa = users.filter((u) => u.assignments.some((a) => roles[a.role_code]?.two_factor)).length;
    const byType = Object.entries(types).map(([key, label]) => ({ key, label, count: referentials.filter((r) => r.type === key).length }));

    return (
        <div className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatTile icon={Users} label="Comptes actifs" value={`${active} / ${users.length}`} note={`${external} contributeurs externes`} />
                <StatTile icon={ShieldCheck} label="Comptes sous 2FA" value={twoFa} note="Profils d’administration et de validation" tone="green" />
                <StatTile icon={Inbox} label="Demandes d’accès" value={pending.length} note="En attente de décision" tone={pending.length ? 'alert' : 'green'} />
                <StatTile icon={Database} label="Éléments de référentiels" value={referentials.length} note={`${byType.filter((t) => t.count).length} référentiels renseignés`} tone="ink" />
            </div>
            <div className="grid gap-5 lg:grid-cols-3">
                <Section title="Référentiels" aside={<button type="button" onClick={() => go('referentials')} className="dgf-link">Gérer</button>} className="lg:col-span-1">
                    <ul className="grid gap-2">
                        {byType.map((t) => (
                            <li key={t.key} className="flex items-center justify-between gap-3 text-sm">
                                <span className="text-dgf-ink">{t.label}</span>
                                <span className="dgf-num rounded-full bg-[#F1EFEA] px-2 text-xs font-semibold text-[#9C5118]">{t.count}</span>
                            </li>
                        ))}
                    </ul>
                </Section>
                <Section title="Interfaces externes" aside="ADM-14 · état des échanges">
                    <ul className="grid gap-2">
                        {interfaces.map((i) => (
                            <li key={i.name} className="flex items-center justify-between gap-3 rounded-xl border border-[#F1EFEA] px-3 py-2 text-sm">
                                <span className="flex items-center gap-2 font-medium text-dgf-ink">
                                    <PlugZap className="size-4 text-dgf-muted" /> {i.name}
                                </span>
                                <Tag tone="neutral">{i.status}</Tag>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-3 text-xs text-dgf-muted">Aucune connexion n’est active : elles exigent une autorisation et un environnement fournis par la DGF.</p>
                </Section>
                <Section title="Dernières tâches planifiées">
                    {jobs.length === 0 ? (
                        <Empty>Aucune exécution enregistrée.</Empty>
                    ) : (
                        <ol className="relative grid gap-3 border-l-2 border-[#F1EFEA] pl-4">
                            {jobs.slice(0, 6).map((j) => (
                                <li key={j.id} className="relative text-sm">
                                    <span aria-hidden className={cn('absolute top-1.5 -left-[1.4rem] size-2.5 rounded-full ring-4 ring-white', j.status === 'ok' ? 'bg-dgf-green' : 'bg-dgf-danger')} />
                                    <p className="font-mono text-xs font-semibold text-dgf-ink">{j.name}</p>
                                    <p className="text-xs text-dgf-muted">
                                        {j.message} · {new Date(j.ran_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                                    </p>
                                </li>
                            ))}
                        </ol>
                    )}
                </Section>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ Users */

function UsersTab({ users, roles, canManage }: Props) {
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(false);
    const shown = useMemo(() => users.filter((u) => `${u.name} ${u.email} ${u.assignments.map((a) => roles[a.role_code]?.name).join(' ')}`.toLowerCase().includes(q.toLowerCase())), [users, q, roles]);
    const setStatus = (u: Account, status: Account['status']) => router.put(`/administration/utilisateurs/${u.id}`, { name: u.name, status }, { preserveScroll: true });

    return (
        <Section
            title="Comptes et habilitations"
            aside={
                <div className="flex items-center gap-2">
                    <TextInput placeholder="Rechercher un compte ou un rôle" value={q} onChange={(e) => setQ(e.target.value)} className="h-9 w-64" aria-label="Rechercher un compte" />
                    {canManage && (
                        <Btn icon={UserPlus} onClick={() => setOpen(true)} className="h-9">
                            Nouveau compte
                        </Btn>
                    )}
                </div>
            }
        >
            <div className="-mx-5 -my-5 overflow-x-auto">
                <table className="w-full min-w-[820px] text-sm">
                    <thead>
                        <tr className="border-b border-[#E8E7E3] bg-[#FAF9F6] text-left text-[0.68rem] tracking-wide text-dgf-muted uppercase">
                            <th className="px-5 py-2.5 font-semibold">Compte</th>
                            <th className="px-3 py-2.5 font-semibold">Rôles et périmètres</th>
                            <th className="px-3 py-2.5 font-semibold">Sécurité</th>
                            <th className="px-3 py-2.5 font-semibold">Statut</th>
                            {canManage && <th className="px-5 py-2.5 text-right font-semibold">Action</th>}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFEA]">
                        {shown.map((u) => {
                            const external = u.assignments.some((a) => EXTERNAL.includes(a.role_code));
                            const needs2fa = u.assignments.some((a) => roles[a.role_code]?.two_factor);
                            return (
                                <tr key={u.id} className="hover:bg-dgf-orange-wash/60">
                                    <td className="px-5 py-2.5">
                                        <div className="flex items-center gap-3">
                                            <Initials name={u.name} tone={external ? 'green' : 'orange'} />
                                            <div className="min-w-0">
                                                <p className="truncate font-semibold text-dgf-ink">{u.name.replace(/\s*\(démonstration\)/u, '')}</p>
                                                <p className="truncate text-xs text-dgf-muted">{u.email}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <div className="flex max-w-md flex-wrap gap-1">
                                            {[...new Map(u.assignments.map((a) => [`${a.role_code}-${a.scope_type}`, a])).values()].map((a) => {
                                                const n = u.assignments.filter((x) => x.role_code === a.role_code && x.scope_type === a.scope_type).length;
                                                return (
                                                    <span key={a.id} className={cn('rounded-full px-2 py-0.5 text-[0.7rem] font-semibold', EXTERNAL.includes(a.role_code) ? 'bg-dgf-green-soft text-dgf-green-ink' : 'bg-dgf-orange-soft text-[#9C5118]')}>
                                                        {roles[a.role_code]?.name.split(' (')[0] ?? a.role_code} · {SCOPES[a.scope_type] ?? a.scope_type}
                                                        {n > 1 ? ` ×${n}` : ''}
                                                        {a.ends_on ? ` · jusqu’au ${date(a.ends_on)}` : ''}
                                                    </span>
                                                );
                                            })}
                                            {u.assignments.length === 0 && <span className="text-xs text-dgf-muted">Aucun rôle</span>}
                                        </div>
                                    </td>
                                    <td className="px-3 py-2.5 text-xs">
                                        {needs2fa ? (
                                            <span className="inline-flex items-center gap-1 font-semibold text-dgf-green-ink">
                                                <BadgeCheck className="size-3.5" /> 2FA {u.two_factor_confirmed_at ? 'active' : 'à enrôler'}
                                            </span>
                                        ) : (
                                            <span className="text-dgf-muted">Mot de passe</span>
                                        )}
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', STATUS[u.status].cls)}>{STATUS[u.status].label}</span>
                                    </td>
                                    {canManage && (
                                        <td className="px-5 py-2.5 text-right">
                                            {u.status === 'active' ? (
                                                <Btn variant="danger" icon={Ban} className="h-8 px-3 text-xs" onClick={() => setStatus(u, 'suspended')}>
                                                    Suspendre
                                                </Btn>
                                            ) : (
                                                <Btn variant="green" className="h-8 px-3 text-xs" onClick={() => setStatus(u, 'active')}>
                                                    Réactiver
                                                </Btn>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {shown.length === 0 && <div className="p-5"><Empty>Aucun compte ne correspond.</Empty></div>}
            </div>
            {open && <NewUserDrawer roles={roles} onClose={() => setOpen(false)} />}
        </Section>
    );
}

function NewUserDrawer({ roles, onClose }: { roles: Props['roles']; onClose: () => void }) {
    const form = useForm({ name: '', email: '', password: '', role_code: 'chef_projet', scope_type: 'global', scope_id: '', status: 'active' });
    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#273142]/35 backdrop-blur-[2px]" role="dialog" aria-modal aria-labelledby="new-user-title" onClick={onClose}>
            <form
                onClick={(e) => e.stopPropagation()}
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/administration/utilisateurs', { onSuccess: onClose, preserveScroll: true });
                }}
                className="flex h-full w-full max-w-md flex-col gap-4 overflow-y-auto rounded-l-3xl bg-white p-6 shadow-2xl"
            >
                <div className="flex items-start justify-between">
                    <div>
                        <h2 id="new-user-title" className="font-serif text-xl font-bold">Nouveau compte</h2>
                        <p className="text-sm text-dgf-muted">Le rôle porte un périmètre (ADM-02). Le 2FA est exigé selon le rôle.</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Fermer" className="p-2 text-dgf-muted hover:bg-dgf-orange-wash">
                        <X className="size-4" />
                    </button>
                </div>
                <Field label="Nom complet" error={form.errors.name}>{(id) => <TextInput id={id} value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} />}</Field>
                <Field label="Adresse électronique" error={form.errors.email}>{(id) => <TextInput id={id} type="email" value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} />}</Field>
                <Field label="Mot de passe initial" hint="12 caractères minimum, complexité exigée" error={form.errors.password}>
                    {(id) => <TextInput id={id} type="password" value={form.data.password} onChange={(e) => form.setData('password', e.target.value)} />}
                </Field>
                <Field label="Rôle" error={form.errors.role_code}>
                    {(id) => (
                        <SelectInput id={id} value={form.data.role_code} onChange={(e) => form.setData('role_code', e.target.value)}>
                            {Object.entries(roles).map(([code, r]) => (
                                <option key={code} value={code}>
                                    {r.name}
                                </option>
                            ))}
                        </SelectInput>
                    )}
                </Field>
                <div className="grid grid-cols-2 gap-3">
                    <Field label="Périmètre" error={form.errors.scope_type}>
                        {(id) => (
                            <SelectInput id={id} value={form.data.scope_type} onChange={(e) => form.setData('scope_type', e.target.value)}>
                                {Object.entries(SCOPES).map(([k, v]) => (
                                    <option key={k} value={k}>
                                        {v}
                                    </option>
                                ))}
                            </SelectInput>
                        )}
                    </Field>
                    <Field label="Identifiant du périmètre" hint="Vide si global" error={form.errors.scope_id}>
                        {(id) => <TextInput id={id} inputMode="numeric" value={form.data.scope_id} onChange={(e) => form.setData('scope_id', e.target.value)} />}
                    </Field>
                </div>
                <div className="mt-auto flex justify-end gap-2 border-t border-[#F1EFEA] pt-4">
                    <Btn type="button" variant="secondary" onClick={onClose}>
                        Annuler
                    </Btn>
                    <Btn type="submit" busy={form.processing} icon={UserPlus}>
                        Créer le compte
                    </Btn>
                </div>
            </form>
        </div>
    );
}

/* ------------------------------------------------------------------ Access requests */

function RequestsTab({ requests, roles, canManage }: { requests: AccessReq[]; roles: Props['roles']; canManage: boolean }) {
    const [reason, setReason] = useState<Record<number, string>>({});
    const decide = (r: AccessReq, status: 'approved' | 'rejected') => router.post(`/administration/demandes/${r.id}`, { status, decision_reason: reason[r.id] ?? '' }, { preserveScroll: true });
    if (!requests.length) return <Empty>Aucune demande d’accès. Les demandes déposées apparaîtront ici avec leur circuit de validation (ADM-03).</Empty>;
    return (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {requests.map((r) => (
                <article key={r.id} className="dgf-panel flex flex-col gap-3 p-5">
                    <div className="flex items-start gap-3">
                        <Initials name={r.name} tone={EXTERNAL.includes(r.role_code) ? 'green' : 'orange'} />
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">{r.name}</p>
                            <p className="truncate text-xs text-dgf-muted">{r.email}</p>
                        </div>
                        <Tag tone={r.status === 'pending' ? 'warn' : r.status === 'approved' ? 'done' : 'danger'}>{r.status === 'pending' ? 'En attente' : r.status === 'approved' ? 'Approuvée' : 'Rejetée'}</Tag>
                    </div>
                    <p className="text-sm">
                        <span className="font-semibold">{roles[r.role_code]?.name ?? r.role_code}</span> · périmètre {SCOPES[r.scope_type] ?? r.scope_type}
                    </p>
                    {r.motivation && <p className="rounded-xl bg-[#FAF9F6] p-3 text-sm text-[#4A5363]">« {r.motivation} »</p>}
                    {r.decision_reason && <p className="text-xs text-dgf-muted">Motif : {r.decision_reason}</p>}
                    {canManage && r.status === 'pending' && (
                        <div className="mt-auto grid gap-2 border-t border-[#F1EFEA] pt-3">
                            <TextInput placeholder="Motif (obligatoire en cas de rejet)" value={reason[r.id] ?? ''} onChange={(e) => setReason({ ...reason, [r.id]: e.target.value })} aria-label="Motif de la décision" />
                            <div className="flex gap-2">
                                <Btn variant="green" className="flex-1" onClick={() => decide(r, 'approved')}>
                                    Approuver
                                </Btn>
                                <Btn variant="danger" className="flex-1" disabled={!reason[r.id]} onClick={() => decide(r, 'rejected')}>
                                    Rejeter
                                </Btn>
                            </div>
                        </div>
                    )}
                </article>
            ))}
        </div>
    );
}

/* ------------------------------------------------------------------ Referentials */

function ReferentialsTab({ referentials, types, canManage }: Props) {
    const keys = Object.keys(types);
    const [type, setType] = useState(keys[0]);
    const form = useForm({ type, code: '', label: '', valid_from: '', valid_to: '' });
    const rows = referentials.filter((r) => r.type === type);
    return (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <Section title={types[type]} aside={<a href="/administration/referentiels.csv" className="dgf-link">Exporter CSV</a>}>
                <div className="mb-4 flex flex-wrap gap-1.5">
                    {keys.map((k) => (
                        <button
                            key={k}
                            type="button"
                            onClick={() => {
                                setType(k);
                                form.setData('type', k);
                            }}
                            className={cn('px-3 py-1.5 text-xs font-semibold', k === type ? 'bg-[#27865B] text-white' : 'bg-[#F1EFEA] text-[#4A5363] hover:bg-dgf-orange-soft')}
                        >
                            {types[k]} · {referentials.filter((r) => r.type === k).length}
                        </button>
                    ))}
                </div>
                {rows.length === 0 ? (
                    <Empty>Aucun élément dans ce référentiel.</Empty>
                ) : (
                    <ul className="grid gap-2 sm:grid-cols-2">
                        {rows.map((r) => (
                            <li key={r.id} className="flex items-start gap-3 rounded-xl border border-[#F1EFEA] p-3">
                                <span className="rounded-lg bg-dgf-orange-soft px-2 py-1 font-mono text-[0.68rem] font-bold text-[#9C5118]">{r.code}</span>
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-dgf-ink">{r.label}</p>
                                    <p className="text-xs text-dgf-muted">
                                        Valide depuis {date(r.valid_from)}
                                        {r.valid_to ? ` jusqu’au ${date(r.valid_to)}` : ''}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </Section>
            {canManage && (
                <Section title="Ajouter un élément" aside="historisé (ADM-08)">
                    <form
                        className="grid gap-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post('/administration/referentiels', { preserveScroll: true, onSuccess: () => form.reset('code', 'label') });
                        }}
                    >
                        <Field label="Référentiel">
                            {(id) => (
                                <SelectInput id={id} value={form.data.type} onChange={(e) => form.setData('type', e.target.value)}>
                                    {keys.map((k) => (
                                        <option key={k} value={k}>
                                            {types[k]}
                                        </option>
                                    ))}
                                </SelectInput>
                            )}
                        </Field>
                        <Field label="Code" error={form.errors.code}>{(id) => <TextInput id={id} value={form.data.code} onChange={(e) => form.setData('code', e.target.value)} />}</Field>
                        <Field label="Libellé" error={form.errors.label}>{(id) => <TextInput id={id} value={form.data.label} onChange={(e) => form.setData('label', e.target.value)} />}</Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Valide du">{(id) => <TextInput id={id} type="date" value={form.data.valid_from} onChange={(e) => form.setData('valid_from', e.target.value)} />}</Field>
                            <Field label="au">{(id) => <TextInput id={id} type="date" value={form.data.valid_to} onChange={(e) => form.setData('valid_to', e.target.value)} />}</Field>
                        </div>
                        <Btn type="submit" busy={form.processing}>
                            Ajouter
                        </Btn>
                    </form>
                </Section>
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ Exchange rates */

function RatesTab({ rates, canManage }: { rates: Rate[]; canManage: boolean }) {
    const form = useForm({ currency_code: 'EUR', rate: '', effective_on: '' });
    // Ascending sort: the Map keeps the last (most recent) rate per currency.
    const latest = [...new Map([...rates].sort((a, b) => a.effective_on.localeCompare(b.effective_on)).map((r) => [r.currency_code, r])).values()];
    return (
        <div className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {latest.map((r) => (
                    <div key={r.currency_code} className="dgf-panel relative overflow-hidden p-4">
                        <span aria-hidden className="absolute -top-6 -right-6 size-20 rounded-full bg-dgf-orange-soft" />
                        <p className="relative font-mono text-xs font-bold text-[#9C5118]">1 {r.currency_code} =</p>
                        <p className="dgf-num relative font-serif text-2xl font-bold">{Number(r.rate).toLocaleString('fr-FR', { maximumFractionDigits: 3 })} <span className="text-sm font-medium text-dgf-muted">FCFA</span></p>
                        <p className="relative text-xs text-dgf-muted">au {date(r.effective_on)} · {rates.filter((x) => x.currency_code === r.currency_code).length} taux daté(s)</p>
                    </div>
                ))}
            </div>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
                <Section title="Historique des taux" aside="appliqués à la date de chaque opération (PRJ-09)">
                    <div className="-mx-5 -my-5 max-h-96 overflow-auto">
                        <table className="w-full text-sm">
                            <thead className="sticky top-0 bg-[#FAF9F6] text-left text-[0.68rem] tracking-wide text-dgf-muted uppercase">
                                <tr>
                                    <th className="px-5 py-2.5">Devise</th>
                                    <th className="px-3 py-2.5 text-right">Taux</th>
                                    <th className="px-5 py-2.5 text-right">En vigueur au</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1EFEA]">
                                {rates.map((r) => (
                                    <tr key={r.id}>
                                        <td className="px-5 py-2 font-mono font-semibold">{r.currency_code}</td>
                                        <td className="dgf-num px-3 py-2 text-right">{Number(r.rate).toLocaleString('fr-FR', { maximumFractionDigits: 6 })}</td>
                                        <td className="dgf-num px-5 py-2 text-right text-dgf-muted">{date(r.effective_on)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Section>
                {canManage && (
                    <Section title="Nouveau taux daté">
                        <form
                            className="grid gap-3"
                            onSubmit={(e) => {
                                e.preventDefault();
                                form.post('/administration/taux', { preserveScroll: true, onSuccess: () => form.reset('rate') });
                            }}
                        >
                            <Field label="Code devise (EUR, USD, UC, DTS, JPY…)" error={form.errors.currency_code}>{(id) => <TextInput id={id} maxLength={5} value={form.data.currency_code} onChange={(e) => form.setData('currency_code', e.target.value.toUpperCase())} />}</Field>
                            <Field label="Contre-valeur de 1 unité en FCFA" error={form.errors.rate}>{(id) => <TextInput id={id} inputMode="decimal" value={form.data.rate} onChange={(e) => form.setData('rate', e.target.value)} />}</Field>
                            <Field label="Date d’effet" error={form.errors.effective_on}>{(id) => <TextInput id={id} type="date" value={form.data.effective_on} onChange={(e) => form.setData('effective_on', e.target.value)} />}</Field>
                            <Btn type="submit" busy={form.processing}>
                                Enregistrer le taux
                            </Btn>
                        </form>
                    </Section>
                )}
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ Circuits */

function CircuitsTab({ workflows, roles }: Props) {
    return (
        <div className="grid gap-5">
            {workflows.length === 0 ? (
                <Empty>Aucun circuit paramétré.</Empty>
            ) : (
                workflows.map((w) => (
                    <Section key={w.id} title={w.name} aside={`module ${w.module} · ${w.steps.length} étape(s) · actions : valider, rejeter avec motif, retourner pour complément`}>
                        <ol className="flex flex-wrap items-center gap-2">
                            <li className="rounded-full bg-[#F1EFEA] px-3 py-1.5 text-xs font-semibold text-[#4A5363]">Dépôt</li>
                            {[...w.steps].sort((a, b) => a.position - b.position).map((s) => (
                                <li key={s.id} className="flex items-center gap-2">
                                    <ArrowRight className="size-4 text-[#D6D3CC]" />
                                    <span className="rounded-2xl border border-[#EFEEEA] bg-white px-3 py-2 text-sm shadow-[0_6px_14px_-12px_rgba(120,60,0,0.8)]">
                                        <span className="block text-[0.65rem] font-bold tracking-wide text-[#9C5118] uppercase">Étape {s.position}</span>
                                        <span className="font-semibold">{roles[s.role_code]?.name ?? s.role_code}</span>
                                        <span className="block text-xs text-dgf-muted">délai cible {s.target_days} j</span>
                                    </span>
                                </li>
                            ))}
                            <li className="flex items-center gap-2">
                                <ArrowRight className="size-4 text-[#D6D3CC]" />
                                <span className="rounded-full bg-dgf-green-soft px-3 py-1.5 text-xs font-semibold text-dgf-green-ink">Validé</span>
                            </li>
                        </ol>
                    </Section>
                ))
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ Announcement */

function AnnouncementTab({ announcement, canManage }: { announcement: Props['announcement']; canManage: boolean }) {
    const form = useForm({ title: announcement?.title ?? '', body: announcement?.body ?? '' });
    return (
        <div className="grid gap-5 lg:grid-cols-2">
            <Section title="Message affiché à tous les utilisateurs" aside="ADM-15">
                {announcement ? (
                    <div className="rounded-2xl border border-dgf-orange-soft bg-dgf-orange-wash p-4 text-sm">
                        <p className="font-semibold">{announcement.title}</p>
                        <p className="mt-1 text-[#4A5363]">{announcement.body}</p>
                    </div>
                ) : (
                    <Empty>Aucun message actif.</Empty>
                )}
            </Section>
            {canManage && (
                <Section title="Publier un message">
                    <form
                        className="grid gap-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post('/administration/annonce', { preserveScroll: true });
                        }}
                    >
                        <Field label="Titre" error={form.errors.title}>{(id) => <TextInput id={id} value={form.data.title} onChange={(e) => form.setData('title', e.target.value)} />}</Field>
                        <Field label="Message" error={form.errors.body}>{(id) => <TextInput id={id} value={form.data.body} onChange={(e) => form.setData('body', e.target.value)} />}</Field>
                        <Btn type="submit" busy={form.processing} icon={Megaphone}>
                            Publier
                        </Btn>
                    </form>
                </Section>
            )}
        </div>
    );
}
