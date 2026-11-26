import { EntryCanvas, EntrySurface } from '@/components/dgf/entry-canvas';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Link, router, useForm } from '@inertiajs/react';
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

type Account = { name: string; email: string; role: string; external: boolean };

// Short labels for the quick-access cards; the full profile name stays in the tooltip and accessible name.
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

const field =
    'h-12 w-full rounded-2xl border border-[#E3E1DC] bg-[#FAF9F6] px-4 text-[0.95rem] text-dgf-ink outline-none transition-[border-color,box-shadow] placeholder:text-dgf-muted/70 focus:border-dgf-orange focus:bg-white focus:ring-4 focus:ring-dgf-orange/20 aria-[invalid=true]:border-dgf-danger';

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
                        <p className="text-dgf-muted mt-1 text-sm">Accès réservé aux agents habilités et aux contributeurs autorisés.</p>
                    </div>
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#E98735] text-[#273142] shadow-[0_8px_18px_-8px_rgba(207,98,0,0.9)]">
                        <LockKeyhole className="size-[1.1rem]" />
                    </span>
                </div>

                {status && (
                    <p role="status" className="border-dgf-orange-soft bg-dgf-orange-wash text-dgf-ink mb-4 rounded-2xl border px-4 py-2.5 text-sm">
                        {status}
                    </p>
                )}

                {hasDemo && (
                    <div
                        role="tablist"
                        aria-label="Mode de connexion"
                        className="mb-5 grid grid-cols-2 gap-1 rounded-[18px] bg-[#F1EFEA] p-1 text-sm font-semibold"
                    >
                        {(
                            [
                                ['credentials', 'Identifiants'],
                                ['demo', 'Accès rapide'],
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
                                className={cn(
                                    'rounded-full px-3 py-2 transition-colors',
                                    tab === key
                                        ? 'bg-white text-[#1F6E4A] shadow-[0_4px_12px_-6px_rgba(0,120,58,0.6)] ring-1 ring-[#CFE6D9]'
                                        : 'text-dgf-muted hover:text-dgf-ink',
                                )}
                            >
                                {label}
                                {key === 'demo' && (
                                    <span className="ml-1.5 rounded-full bg-[#27865B] px-1.5 text-[0.7rem] text-white">{accounts.length}</span>
                                )}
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
                                    className="text-dgf-muted hover:text-dgf-ink absolute inset-y-0 right-1 flex w-11 items-center justify-center rounded-r-2xl"
                                >
                                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                </button>
                            </div>
                            <InputError id="password-error" message={errors.password} />
                        </div>
                        <button
                            type="submit"
                            disabled={processing}
                            className="mt-1 inline-flex h-13 items-center justify-center gap-2 bg-[#E98735] text-[1.1rem] font-bold text-[#273142] shadow-[0_10px_22px_-12px_rgba(201,104,30,0.8)] transition-[filter,transform] hover:brightness-110 active:translate-y-px disabled:opacity-70"
                        >
                            {processing && <LoaderCircle className="size-4 animate-spin" />}
                            {processing ? 'Connexion…' : 'Se connecter'}
                        </button>
                    </form>
                    <p className="text-dgf-muted mt-4 text-xs leading-relaxed">
                        Double authentification pour les profils de validation et d’administration. Session fermée après 30 minutes d’inactivité.
                    </p>
                </div>

                {hasDemo && (
                    <div role="tabpanel" id="panel-demo" aria-labelledby="tab-demo" hidden={tab !== 'demo'}>
                        <p className="text-dgf-muted mb-3 flex items-center gap-2 text-xs">
                            Profils préconfigurés, entrée directe sans mot de passe.
                        </p>
                        <ProfileGroup title="DGF / DSEPPP" accounts={accounts.filter((a) => !a.external)} entering={entering} onEnter={enter} />
                        <ProfileGroup
                            title="Contributeurs externes"
                            tone="green"
                            accounts={accounts.filter((a) => a.external)}
                            entering={entering}
                            onEnter={enter}
                        />
                    </div>
                )}
            </EntrySurface>
        </EntryCanvas>
    );
}

function ProfileGroup({
    title,
    accounts,
    entering,
    onEnter,
    tone = 'orange',
}: {
    title: string;
    accounts: Account[];
    entering: string | null;
    onEnter: (email: string) => void;
    tone?: 'orange' | 'green';
}) {
    if (!accounts.length) return null;
    return (
        <div className="mt-3 first-of-type:mt-0">
            <p className="text-dgf-muted mb-1.5 text-[0.68rem] font-semibold tracking-[0.1em] uppercase">{title}</p>
            {/* external contributors show a long function (« Responsable passation des marchés – UGP … »): one per line */}
            <ul className={cn('grid grid-cols-1 gap-1.5', tone !== 'green' && 'sm:grid-cols-2')}>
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
                                className={cn(
                                    'group flex w-full items-center gap-2 rounded-2xl border border-[#E8E7E3] bg-white px-2 py-1.5 text-left transition-colors disabled:opacity-60',
                                    tone === 'green'
                                        ? 'hover:border-[#27865B] hover:bg-[#EAF5EE]'
                                        : 'hover:border-dgf-orange hover:bg-dgf-orange-wash',
                                )}
                            >
                                <span
                                    className={cn(
                                        'flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[0.68rem] font-bold',
                                        tone === 'green' ? 'from-[#27865B] to-[#27865B] text-white' : 'text-dgf-ink from-[#E98735] to-[#E98735]',
                                    )}
                                >
                                    {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : initials}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="text-dgf-ink block truncate text-[0.8rem] leading-tight font-semibold">
                                        {SHORT[account.role] ?? account.role}
                                    </span>
                                    <span className="text-dgf-muted block truncate text-[0.7rem] leading-tight">{account.name}</span>
                                </span>
                                <ArrowRight
                                    className={cn(
                                        'text-dgf-stone size-3.5 shrink-0',
                                        tone === 'green' ? 'group-hover:text-[#1F6E4A]' : 'group-hover:text-dgf-orange-ink',
                                    )}
                                />
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
