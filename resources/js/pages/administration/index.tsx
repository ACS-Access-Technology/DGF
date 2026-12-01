import { Empty, PageHead, Section } from '@/components/dgf/registre';
import { btnLink, Btn, Field, Initials, SelectInput, Tabs, TextInput } from '@/components/dgf/form';
import AppLayout from '@/layouts/app-layout';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import {
    BadgeCheck,
    Ban,
    Database,
    FileDown,
    Megaphone,
    Route,
    ScrollText,
    ShieldCheck,
    SlidersHorizontal,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

type Assignment = { id: number; role_code: string; scope_type: string; scope_id: number | null; starts_on: string | null; ends_on: string | null };
type Account = { id: number; name: string; email: string; status: 'active' | 'suspended' | 'disabled'; is_demo: boolean; two_factor_confirmed_at: string | null; assignments: Assignment[] };
type Referential = { id: number; type: string; code: string; label: string; valid_from: string | null; valid_to: string | null };
type Parameter = { key: string; label: string; value: string | null; unit: string | null; group: string; numeric: boolean };
type CircuitStep = { id: number; circuit: 'national' | 'ptf'; code: string; name: string; actor: string; target_days: number | null };
type Props = {
    users: Account[];
    roles: Record<string, { name: string; two_factor: boolean }>;
    referentials: Referential[];
    types: Record<string, string>;
    announcement: { title: string; body: string } | null;
    parameters: Parameter[];
    circuitSteps: CircuitStep[];
    canManage: boolean;
};
type TabKey = 'users' | 'referentials' | 'parameters' | 'circuits' | 'announcement';

const STATUS: Record<Account['status'], { label: string; cls: string }> = {
    active: { label: 'Actif', cls: 'bg-dgf-green-soft text-dgf-green-ink' },
    suspended: { label: 'Suspendu', cls: 'bg-dgf-warn-soft text-dgf-warn' },
    disabled: { label: 'Désactivé', cls: 'bg-[#F1EFEA] text-dgf-muted' },
};
const SCOPES: Record<string, string> = { global: 'Global', project: 'Projet', donor: 'Bailleur', sector: 'Secteur', ministry: 'Ministère' };
const EXTERNAL = ['ugp', 'acteur_depense', 'dgmp', 'ministere', 'ptf', 'prestataire'];

export default function Admin(props: Props) {
    const { users, referentials, canManage } = props;
    const [tab, setTab] = useState<TabKey>('users');

    return (
        <AppLayout breadcrumbs={[{ title: 'Administration', href: '/administration' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={ShieldCheck}
                    title="Administration"
                    meta="Comptes et habilitations, référentiels, délais et seuils, circuits de la dépense et annonces."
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
                        { key: 'users', label: 'Comptes', icon: Users, count: users.length },
                        { key: 'referentials', label: 'Référentiels', icon: Database, count: referentials.length },
                        { key: 'parameters', label: 'Délais et seuils', icon: SlidersHorizontal, count: props.parameters.length },
                        { key: 'circuits', label: 'Circuits de la dépense', icon: Route },
                        { key: 'announcement', label: 'Annonce', icon: Megaphone },
                    ]}
                />

                {tab === 'users' && <UsersTab {...props} />}
                {tab === 'referentials' && <ReferentialsTab {...props} />}
                {tab === 'parameters' && <ParametersTab parameters={props.parameters} canManage={canManage} />}
                {tab === 'circuits' && <CircuitsTab steps={props.circuitSteps} canManage={canManage} />}
                {tab === 'announcement' && <AnnouncementTab announcement={props.announcement} canManage={canManage} />}
            </div>
        </AppLayout>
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
                                                <p className="truncate font-semibold text-dgf-ink">{u.name}</p>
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
                        <p className="text-sm text-dgf-muted">Le rôle porte un périmètre. Le 2FA est exigé selon le rôle.</p>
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
                <Section title="Ajouter un élément" aside="historisé">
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


/* ------------------------------------------------------------------ Parameters */

/** One editable value: the save button appears only once the value changes. */
function InlineValue({
    value,
    numeric,
    label,
    url,
    field,
    canManage,
    suffix,
}: {
    value: string | number | null;
    numeric: boolean;
    label: string;
    url: string;
    field: string;
    canManage: boolean;
    suffix?: string | null;
}) {
    const initial = value === null ? '' : String(value);
    const [draft, setDraft] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    if (!canManage)
        return (
            <span className="dgf-num font-semibold">
                {initial || 'non fixé'} {initial && suffix}
            </span>
        );
    const save = () =>
        router.post(
            url,
            { [field]: draft === '' ? null : draft },
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onError: (e) => setError(Object.values(e)[0] ?? 'Valeur refusée'),
                onSuccess: () => setError(null),
            },
        );
    return (
        <span className="flex flex-wrap items-center justify-end gap-2">
            <TextInput aria-label={label} inputMode={numeric ? 'decimal' : 'text'} className="h-9 w-24 text-right" value={draft} placeholder="non fixé" onChange={(e) => setDraft(e.target.value)} />
            {suffix && <span className="w-40 text-xs text-dgf-muted">{suffix}</span>}
            {draft !== initial && (
                <Btn className="h-9 px-3 text-xs" busy={busy} onClick={save}>
                    Enregistrer
                </Btn>
            )}
            {error && <span className="w-full text-right text-xs text-dgf-danger">{error}</span>}
        </span>
    );
}

function ParametersTab({ parameters, canManage }: { parameters: Parameter[]; canManage: boolean }) {
    const groups = [...new Set(parameters.map((p) => p.group))];
    return (
        <div className="grid gap-5 lg:grid-cols-2">
            {groups.map((g) => (
                <Section key={g} title={g}>
                    <ul className="-my-1 divide-y divide-dgf-rule">
                        {parameters
                            .filter((p) => p.group === g)
                            .map((p) => (
                                <li key={p.key} className="grid gap-2 py-2.5 text-sm md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                                    <span className="min-w-0">{p.label}</span>
                                    <InlineValue value={p.value} numeric={p.numeric} label={p.label} url={`/administration/parametres/${p.key}`} field="value" canManage={canManage} suffix={p.unit} />
                                </li>
                            ))}
                    </ul>
                </Section>
            ))}
            <p className="text-xs text-dgf-muted lg:col-span-2">
                Valeurs proposées par les spécifications, à valider avec la DSEPPP. Une valeur vide laisse sans effet la règle qui l’utilise. Les alertes sont recalculées au prochain passage du moteur ; chaque modification est inscrite au journal d’audit.
            </p>
        </div>
    );
}

/* ------------------------------------------------------------------ Circuits */

const CIRCUITS = { national: 'Circuit national', ptf: 'Circuit du bailleur (compte spécial ou paiement direct)' };

function CircuitsTab({ steps, canManage }: { steps: CircuitStep[]; canManage: boolean }) {
    return (
        <div className="grid gap-5">
            {(['national', 'ptf'] as const).map((c) => {
                const rows = steps.filter((s) => s.circuit === c);
                // the deferral branch (3a) runs only when a visa is deferred: it stays out of the target of the circuit
                const target = rows.filter((s) => !/[a-z]$/.test(s.code)).reduce((sum, s) => sum + (s.target_days ?? 0), 0);
                const missing = rows.filter((s) => s.target_days === null).length;
                return (
                    <Section key={c} title={CIRCUITS[c]} aside={`cible : ${target} jours ouvrés${missing ? ` · ${missing} étape(s) sans délai` : ''}`}>
                        {rows.length === 0 ? (
                            <Empty>Aucune étape enregistrée.</Empty>
                        ) : (
                            <ol className="-my-1 divide-y divide-dgf-rule">
                                {rows.map((s) => (
                                    <li key={s.id} className="grid gap-2 py-2.5 text-sm md:grid-cols-[3rem_minmax(0,1fr)_auto] md:items-center">
                                        <span className="font-mono text-xs font-bold text-[#9C5118] dark:text-dgf-orange">{s.code}</span>
                                        <span className="min-w-0">
                                            <b>{s.actor}</b>
                                            <span className="block text-xs text-dgf-muted">{s.name}</span>
                                        </span>
                                        <InlineValue value={s.target_days} numeric label={`Délai de l’étape ${s.code}`} url={`/administration/circuits/${s.id}`} field="target_days" canManage={canManage} suffix="jours ouvrés" />
                                    </li>
                                ))}
                            </ol>
                        )}
                    </Section>
                );
            })}
            <p className="text-xs text-dgf-muted">
                Délais en jours ouvrés, comptés à partir du lendemain de l’entrée dans l’étape. Un dossier qui dépasse le délai de son étape ouvre une alerte « Circuit de la dépense » ; une étape sans délai n’en déclenche aucune. Les dossiers en cours suivent aussitôt les nouveaux délais.
            </p>
        </div>
    );
}


/* ------------------------------------------------------------------ Announcement */

function AnnouncementTab({ announcement, canManage }: { announcement: Props['announcement']; canManage: boolean }) {
    const form = useForm({ title: announcement?.title ?? '', body: announcement?.body ?? '' });
    return (
        <div className="grid gap-5 lg:grid-cols-2">
            <Section title="Message affiché à tous les utilisateurs" >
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
