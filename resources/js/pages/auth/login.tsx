import { LifecycleThread } from '@/components/dgf/registre';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

type Account = { name: string; email: string; role: string };

const EXTERNAL = ['Coordonnateur de projet (UGP)', 'Acteur de la dépense', 'Acteur des marchés publics (DGMP)', 'Ministère technique / MPD', 'Partenaire technique et financier'];

export default function Login({ status, canResetPassword, accounts = [] }: { status?: string; canResetPassword?: boolean; accounts?: Account[] }) {
    const { data, setData, post, processing, errors, reset } = useForm({ email: '', password: '' });
    const [entering, setEntering] = useState<string | null>(null);

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post(route('login'), { onFinish: () => reset('password') });
    };

    const enter = (email: string) => {
        setEntering(email);
        router.post(route('login.enter'), { email }, { onFinish: () => setEntering(null) });
    };

    const internal = accounts.filter((a) => !EXTERNAL.includes(a.role));
    const external = accounts.filter((a) => EXTERNAL.includes(a.role));

    return (
        <div className="grid min-h-svh bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <Head title="Connexion" />

            <main className="flex flex-col px-6 py-8 sm:px-10 lg:px-14">
                <div className="flex items-center gap-3">
                    <img src="/brand/dgf.png" alt="" className="h-11 w-auto" />
                    <div className="leading-tight">
                        <p className="font-serif text-base font-semibold text-dgf-ink">Direction Générale des Financements</p>
                        <p className="text-xs text-dgf-muted">République de Côte d’Ivoire · DSEPPP</p>
                    </div>
                </div>

                <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
                    <p className="dgf-eyebrow mb-3">Plateforme de suivi des projets</p>
                    <h1 className="font-serif text-3xl font-semibold tracking-tight text-dgf-ink">Connexion</h1>
                    <p className="mt-2 text-sm text-dgf-muted">Accès réservé aux agents habilités et aux contributeurs autorisés.</p>

                    <form className="mt-8 flex flex-col gap-4" onSubmit={submit} noValidate>
                        <div className="grid gap-1.5">
                            <Label htmlFor="email">Adresse électronique</Label>
                            <Input id="email" type="email" autoComplete="username" autoFocus required value={data.email} onChange={(e) => setData('email', e.target.value)} className="h-10 rounded-sm" />
                            <InputError message={errors.email} />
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
                            <Input id="password" type="password" autoComplete="current-password" required value={data.password} onChange={(e) => setData('password', e.target.value)} className="h-10 rounded-sm" />
                            <InputError message={errors.password} />
                        </div>
                        <Button type="submit" disabled={processing} className="mt-2 h-10 rounded-sm font-semibold">
                            {processing && <LoaderCircle className="size-4 animate-spin" />}
                            Se connecter
                        </Button>
                        {status && <p className="text-sm text-dgf-green-ink">{status}</p>}
                        <p className="text-xs text-dgf-muted">Double authentification exigée pour les profils de validation et d’administration. Session fermée après 30 minutes d’inactivité.</p>
                    </form>

                    {accounts.length > 0 && (
                        <div className="mt-10 border-t border-dgf-rule pt-6">
                            <p className="flex items-center gap-2 text-xs font-semibold text-dgf-ink">
                                <span className="rounded-sm bg-dgf-warn-soft px-1.5 py-0.5 text-dgf-warn">Démonstration</span>
                                Entrer avec un profil fictif
                            </p>
                            <AccountList title="Profils DGF / DSEPPP" accounts={internal} entering={entering} onEnter={enter} />
                            <AccountList title="Contributeurs externes" accounts={external} entering={entering} onEnter={enter} />
                        </div>
                    )}
                </div>

                <p className="text-[0.7rem] text-dgf-muted">Version de démonstration · données fictives · ACS Group pour la DGF</p>
            </main>

            <aside
                aria-hidden
                className="relative hidden overflow-hidden border-l border-dgf-rule bg-dgf-paper lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col lg:justify-between"
                style={{ backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 39px, var(--color-dgf-rule) 39px 40px)' }}
            >
                <span className="absolute inset-y-0 left-16 w-px bg-dgf-orange/60" />
                <span className="absolute inset-y-0 left-[4.3rem] w-px bg-dgf-orange/25" />
                <div className="relative pt-[120px] pr-14 pl-28">
                    <p className="font-serif text-[2.6rem] leading-[1.12] font-semibold tracking-tight text-dgf-ink">
                        Chaque financement,
                        <br />
                        de la signature
                        <br />
                        <span className="text-dgf-orange-ink">à la clôture.</span>
                    </p>
                    <p className="mt-6 max-w-md text-[0.95rem] leading-relaxed text-dgf-muted">
                        Référentiel unique des projets, conventions et indicateurs de l’État : exécution physique et financière, échéances, courriers et documents réunis dans un même registre.
                    </p>
                </div>
                <div className="relative mb-16 mr-14 ml-28 rounded-md border border-dgf-line bg-white/90 p-6">
                    <p className="dgf-eyebrow mb-5">Cycle de vie d’un projet</p>
                    <LifecycleThread current="en_execution" />
                </div>
            </aside>
        </div>
    );
}

function AccountList({ title, accounts, entering, onEnter }: { title: string; accounts: Account[]; entering: string | null; onEnter: (email: string) => void }) {
    if (!accounts.length) return null;
    return (
        <div className="mt-4">
            <p className="mb-1.5 text-[0.68rem] font-semibold tracking-wide text-dgf-muted uppercase">{title}</p>
            <ul className="divide-y divide-dgf-rule rounded-sm border border-dgf-line">
                {accounts.map((account) => (
                    <li key={account.email}>
                        <button
                            type="button"
                            disabled={entering !== null}
                            onClick={() => onEnter(account.email)}
                            className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-dgf-orange-wash disabled:opacity-60"
                        >
                            <span className="min-w-0">
                                <span className="block truncate text-sm font-medium text-dgf-ink">{account.role}</span>
                                <span className="block truncate text-xs text-dgf-muted">{account.name}</span>
                            </span>
                            {entering === account.email ? <LoaderCircle className="size-4 shrink-0 animate-spin text-dgf-orange" /> : <span className="shrink-0 text-xs font-semibold text-dgf-orange-ink">Entrer →</span>}
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}
