import { EntryCanvas, EntrySurface } from '@/components/dgf/entry-canvas';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Link, router, useForm } from '@inertiajs/react';
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

type Account = { name: string; email: string; role: string };

// Short labels for the demo cards; the full CDC profile name stays in the tooltip and accessible name.
const SHORT: Record<string, string> = {
    'Administrateur général (DSI / DSEPPP)': 'Administrateur',
    'Directeur Général (DGF)': 'Directeur Général',
    'Directeur (DSEPPP)': 'Directeur DSEPPP',
    'Sous-directeur / Chef de service': 'Sous-directeur',
    'Chef de projet / Chargé de portefeuille': 'Chef de projet',
    'Chargé de suivi-évaluation': 'Suivi-évaluation',
    'Superviseur du portefeuille': 'Superviseur',
    'Gestionnaire documentaire / Archiviste': 'Archiviste',
    'Assistant administratif': 'Assistant',
    'Coordonnateur de projet (UGP)': 'UGP',
    'Acteur de la dépense': 'Acteur de la dépense',
    'Acteur des marchés publics (DGMP)': 'DGMP',
    'Ministère technique / MPD': 'Ministère / MPD',
    'Partenaire technique et financier': 'Partenaire (PTF)',
};
const EXTERNAL = ['Coordonnateur de projet (UGP)', 'Acteur de la dépense', 'Acteur des marchés publics (DGMP)', 'Ministère technique / MPD', 'Partenaire technique et financier'];

const field =
    'h-12 w-full rounded-2xl border border-[#E6DED3] bg-[#FFFBF6] px-4 text-[0.95rem] text-dgf-ink outline-none transition-[border-color,box-shadow] placeholder:text-dgf-muted/70 focus:border-dgf-orange focus:bg-white focus:ring-4 focus:ring-dgf-orange/20 aria-[invalid=true]:border-dgf-danger';

export default function Login({ status, canResetPassword, accounts = [] }: { status?: string; canResetPassword?: boolean; accounts?: Account[] }) {
    const { data, setData, post, processing, errors, reset } = useForm({ email: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [tab, setTab] = useState<'credentials' | 'demo'>('credentials');
    const [entering, setEntering] = useState<string | null>(null);

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post(route('login'), { onFinish: () => reset('password') });
    };

    const enter = (email: string) => {
        setEntering(email);
        router.post(route('login.enter'), { email }, { onFinish: () => setEntering(null) });
    };

    const hasDemo = accounts.length > 0;

    return (
        <EntryCanvas title="Connexion">
            <EntrySurface labelledBy="login-title">
                <div className="mt-1 mb-5 flex items-start justify-between gap-4">
                    <div>
                        <h1 id="login-title" className="font-serif text-[1.7rem] font-bold tracking-tight">
                            Connexion
                        </h1>
                        <p className="mt-1 text-sm text-dgf-muted">Accès réservé aux agents habilités et aux contributeurs autorisés.</p>
                    </div>
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF9F33] to-[#CF6200] text-white shadow-[0_8px_18px_-8px_rgba(207,98,0,0.9)]">
                        <LockKeyhole className="size-[1.1rem]" />
                    </span>
                </div>

                {status && (
                    <p role="status" className="mb-4 rounded-2xl border border-dgf-orange-soft bg-dgf-orange-wash px-4 py-2.5 text-sm text-dgf-ink">
                        {status}
                    </p>
                )}

                {hasDemo && (
                    <div role="tablist" aria-label="Mode de connexion" className="mb-5 grid grid-cols-2 gap-1 rounded-[18px] bg-[#F3EDE4] p-1 text-sm font-semibold">
                        {(
                            [
                                ['credentials', 'Identifiants'],
                                ['demo', 'Démonstration'],
                            ] as const
                        ).map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                role="tab"
                                id={`tab-${key}`}
                                aria-selected={tab === key}
                                aria-controls={`panel-${key}`}
                                onClick={() => setTab(key)}
                                className={cn('rounded-full px-3 py-2 transition-colors', tab === key ? 'bg-white text-[#00783A] shadow-[0_4px_12px_-6px_rgba(0,120,58,0.6)] ring-1 ring-[#BFE3CD]' : 'text-dgf-muted hover:text-dgf-ink')}
                            >
                                {label}
                                {key === 'demo' && <span className="ml-1.5 rounded-full bg-[#00783A] px-1.5 text-[0.7rem] text-white">{accounts.length}</span>}
                            </button>
                        ))}
                    </div>
                )}

                <div role="tabpanel" id="panel-credentials" aria-labelledby={hasDemo ? 'tab-credentials' : undefined} hidden={tab !== 'credentials'}>
                    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
                        <div className="grid gap-1.5">
                            <Label htmlFor="email">Adresse électronique</Label>
                            <input
                                id="email"
                                type="email"
                                autoComplete="username"
                                autoFocus
                                required
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                aria-invalid={errors.email ? true : undefined}
                                aria-describedby={errors.email ? 'email-error' : undefined}
                                placeholder="prenom.nom@…"
                                className={field}
                            />
                            <InputError id="email-error" message={errors.email} />
                        </div>
                        <div className="grid gap-1.5">
                            <div className="flex items-baseline justify-between">
                                <Label htmlFor="password">Mot de passe</Label>
                                {canResetPassword && (
                                    <Link href={route('password.request')} className="dgf-link text-xs">
                                        Mot de passe oublié ?
                                    </Link>
                                )}
                            </div>
                            <div className="relative">
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    required
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    aria-invalid={errors.password ? true : undefined}
                                    aria-describedby={errors.password ? 'password-error' : undefined}
                                    className={`${field} pr-11`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((v) => !v)}
                                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                                    aria-pressed={showPassword}
                                    className="absolute inset-y-0 right-1 flex w-11 items-center justify-center rounded-r-2xl text-dgf-muted hover:text-dgf-ink"
                                >
                                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                </button>
                            </div>
                            <InputError id="password-error" message={errors.password} />
                        </div>
                        <button
                            type="submit"
                            disabled={processing}
                            className="mt-1 inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#CF6200] via-[#BA5800] to-[#A84D00] text-[1.2rem] font-bold text-white shadow-[0_14px_28px_-12px_rgba(168,77,0,0.85)] transition-[filter,transform] hover:brightness-110 active:translate-y-px disabled:opacity-70"
                        >
                            {processing && <LoaderCircle className="size-4 animate-spin" />}
                            {processing ? 'Connexion…' : 'Se connecter'}
                        </button>
                    </form>
                    <p className="mt-4 text-xs leading-relaxed text-dgf-muted">
                        Double authentification pour les profils de validation et d’administration. Session fermée après 30 minutes d’inactivité.
                    </p>
                </div>

                {hasDemo && (
                    <div role="tabpanel" id="panel-demo" aria-labelledby="tab-demo" hidden={tab !== 'demo'}>
                        <p className="mb-3 flex items-center gap-2 text-xs text-dgf-muted">
                            <span className="rounded-sm bg-dgf-warn-soft px-1.5 py-0.5 font-semibold text-dgf-warn">Démonstration</span>
                            Comptes fictifs, entrée directe sans mot de passe.
                        </p>
                        <ProfileGroup title="DGF / DSEPPP" accounts={accounts.filter((a) => !EXTERNAL.includes(a.role))} entering={entering} onEnter={enter} />
                        <ProfileGroup title="Contributeurs externes" tone="green" accounts={accounts.filter((a) => EXTERNAL.includes(a.role))} entering={entering} onEnter={enter} />
                    </div>
                )}
            </EntrySurface>
        </EntryCanvas>
    );
}

function ProfileGroup({ title, accounts, entering, onEnter, tone = 'orange' }: { title: string; accounts: Account[]; entering: string | null; onEnter: (email: string) => void; tone?: 'orange' | 'green' }) {
    if (!accounts.length) return null;
    return (
        <div className="mt-3 first-of-type:mt-0">
            <p className="mb-1.5 text-[0.68rem] font-semibold tracking-[0.1em] text-dgf-muted uppercase">{title}</p>
            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {accounts.map((account) => {
                    const busy = entering === account.email;
                    const initials = account.name
                        .split(/\s+/)
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase();
                    return (
                        <li key={account.email}>
                            <button
                                type="button"
                                disabled={entering !== null}
                                onClick={() => onEnter(account.email)}
                                title={`${account.role} — ${account.name}`}
                                aria-label={`Entrer en tant que ${account.role}, ${account.name}`}
                                className={cn('group flex w-full items-center gap-2 rounded-2xl border border-[#EDE5DA] bg-white px-2 py-1.5 text-left transition-colors disabled:opacity-60', tone === 'green' ? 'hover:border-[#009A44] hover:bg-[#EAF6EF]' : 'hover:border-dgf-orange hover:bg-dgf-orange-wash')}
                            >
                                <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[0.68rem] font-bold', tone === 'green' ? 'from-[#1DB866] to-[#006B32] text-white' : 'from-[#FFB561] to-[#F47F00] text-dgf-ink')}>
                                    {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : initials}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[0.8rem] leading-tight font-semibold text-dgf-ink">{SHORT[account.role] ?? account.role}</span>
                                    <span className="block truncate text-[0.7rem] leading-tight text-dgf-muted">{account.name}</span>
                                </span>
                                <ArrowRight className={cn('size-3.5 shrink-0 text-dgf-stone', tone === 'green' ? 'group-hover:text-[#00783A]' : 'group-hover:text-dgf-orange-ink')} />
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
