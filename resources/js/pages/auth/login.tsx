import { EntryCanvas, EntrySurface } from '@/components/dgf/entry-canvas';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Building2, Eye, EyeOff, HandCoins, HardHat, Landmark, LoaderCircle, LockKeyhole } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

type Hat = 'dseppp' | 'ugp' | 'ptf' | 'ministere';
type Account = { name: string; email: string; role: string; external: boolean; technical: boolean; hat: Hat | null; context: string | null };

// The four hats of the profile picker, in the order of the follow-up chain.
const HATS: { key: Hat; title: string; text: string; icon: typeof Landmark }[] = [
    { key: 'dseppp', title: 'DSEPPP / DGF', text: 'Vue portefeuille, alertes et rapports consolidés', icon: Landmark },
    { key: 'ugp', title: 'UGP', text: 'Saisie de l’avancement et signalement des blocages', icon: HardHat },
    { key: 'ptf', title: 'PTF / Bailleur', text: 'Projets financés et ANO à traiter', icon: HandCoins },
    { key: 'ministere', title: 'Ministère technique', text: 'Projets du secteur et formalités terrain', icon: Building2 },
];

// Short labels for the quick-access cards; the full profile name stays in the tooltip and accessible name.
const SHORT: Record<string, string> = {
    'Sous-directeur / Chef de service': 'Sous-directeur',
    'Ministère technique / MPD': 'Ministère / MPD',
    'Partenaire technique et financier': 'Partenaire (PTF)',
};

const field =
    'h-12 w-full rounded-2xl border border-[#E3E1DC] bg-[#FAF9F6] px-4 text-[0.95rem] text-dgf-ink outline-none transition-[border-color,box-shadow] placeholder:text-dgf-muted/70 focus:border-dgf-orange focus:bg-white focus:ring-4 focus:ring-dgf-orange/20 aria-[invalid=true]:border-dgf-danger';

export default function Login({ status, canResetPassword, accounts = [] }: { status?: string; canResetPassword?: boolean; accounts?: Account[] }) {
    // step 1: the institutional context; step 2: authentication within it (the server checks the account holds it)
    const [hat, setHat] = useState<Hat | null>(null);
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({ email: '', password: '', context: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [entering, setEntering] = useState<string | null>(null);
    const [enterError, setEnterError] = useState<string | null>(null);
    const selected = HATS.find((h) => h.key === hat) ?? null;
    const shortcuts = accounts.filter((a) => a.hat === hat);

    const choose = (key: Hat) => {
        setHat(key);
        clearErrors();
        setEnterError(null);
        const own = accounts.filter((a) => a.hat === key);
        setData({ email: own[0]?.email ?? '', password: '', context: key });
        // outside the DGF, a context has a single preconfigured account (local only): enter the platform at once
        if (key !== 'dseppp' && own.length === 1) enter(own[0].email, key);
    };

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post(route('login'), { onFinish: () => reset('password') });
    };

    const enter = (email: string, context: Hat | null = hat) => {
        setEntering(email);
        router.post(route('login.enter'), { email, context }, { onFinish: () => setEntering(null), onError: (e) => setEnterError(e.context ?? null) });
    };

    return (
        <EntryCanvas title="Connexion">
            <EntrySurface labelledBy="login-title">
                <div className="mt-1 mb-5 flex items-start justify-between gap-4">
                    <div>
                        <h1 id="login-title" className="font-serif text-[1.7rem] font-bold tracking-tight">
                            {selected ? selected.title : 'Connexion'}
                        </h1>
                        <p className="text-dgf-muted mt-1 text-sm">
                            {selected ? selected.text : 'Choisissez le contexte institutionnel dans lequel vous intervenez.'}
                        </p>
                    </div>
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#E98735] text-[#273142] shadow-[0_8px_18px_-8px_rgba(207,98,0,0.9)]">
                        {selected ? <selected.icon className="size-[1.1rem]" /> : <LockKeyhole className="size-[1.1rem]" />}
                    </span>
                </div>

                {status && (
                    <p role="status" className="border-dgf-orange-soft bg-dgf-orange-wash text-dgf-ink mb-4 rounded-2xl border px-4 py-2.5 text-sm">
                        {status}
                    </p>
                )}

                {!selected ? (
                    <ul className="grid grid-cols-2 gap-2.5" aria-label="Contextes">
                        {HATS.map((h) => {
                            const Icon = h.icon;
                            return (
                                <li key={h.key}>
                                    <button
                                        type="button"
                                        onClick={() => choose(h.key)}
                                        aria-label={`Choisir le contexte ${h.title}`}
                                        className="group hover:border-dgf-orange hover:bg-dgf-orange-wash flex h-full w-full flex-col gap-2 rounded-[18px] border border-[#E8E7E3] bg-white p-3.5 text-left transition-colors dark:border-white/10 dark:bg-white/5"
                                    >
                                        <span className="flex items-center justify-between">
                                            <span className="flex size-9 items-center justify-center rounded-full bg-[#E98735] text-[#273142]">
                                                <Icon className="size-4" />
                                            </span>
                                            <ArrowRight className="text-dgf-stone group-hover:text-dgf-orange-ink size-4" />
                                        </span>
                                        <span className="text-dgf-ink text-[0.95rem] leading-tight font-bold">{h.title}</span>
                                        <span className="text-dgf-muted text-[0.75rem] leading-snug">{h.text}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <>
                        <button type="button" onClick={() => setHat(null)} className="dgf-link mb-4 inline-flex items-center gap-1.5 text-sm">
                            <ArrowLeft className="size-4" /> Changer de contexte
                        </button>
                        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
                            <InputError message={errors.context ?? enterError ?? undefined} />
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
                        {/* local environments only (DGF_DEMO_LOGIN): the preconfigured accounts of this context, same context check */}
                        <ProfileGroup title="Comptes préconfigurés de ce contexte" accounts={shortcuts} entering={entering} onEnter={enter} />
                    </>
                )}
                {!selected && accounts.some((a) => a.technical) && (
                    <ProfileGroup title="Administration" tone="grey" accounts={accounts.filter((a) => a.technical)} entering={entering} onEnter={enter} />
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
    tone?: 'orange' | 'green' | 'grey';
}) {
    if (!accounts.length) return null;
    return (
        <div className="mt-4">
            <p className="text-dgf-muted mb-1.5 text-[0.68rem] font-semibold tracking-[0.1em] uppercase">{title}</p>
            {/* DSEPPP profiles in two columns; external and technical ones, with longer labels, one per line */}
            <ul className={cn('grid grid-cols-1 gap-1.5', tone === 'orange' && 'sm:grid-cols-2')}>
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
                                        : tone === 'grey'
                                          ? 'bg-[#F7F6F3] hover:border-[#7B8494] hover:bg-[#EFEEEA]'
                                          : 'hover:border-dgf-orange hover:bg-dgf-orange-wash',
                                )}
                            >
                                <span
                                    className={cn(
                                        'flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[0.68rem] font-bold',
                                        tone === 'green'
                                            ? 'from-[#27865B] to-[#27865B] text-white'
                                            : tone === 'grey'
                                              ? 'from-[#B8BCC4] to-[#B8BCC4] text-[#273142]'
                                              : 'text-dgf-ink from-[#E98735] to-[#E98735]',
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
                                        tone === 'green'
                                            ? 'group-hover:text-[#1F6E4A]'
                                            : tone === 'grey'
                                              ? 'group-hover:text-[#4A5363]'
                                              : 'group-hover:text-dgf-orange-ink',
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
