import { FinancingBackdrop } from '@/components/dgf/financing-backdrop';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Eye, EyeOff, LoaderCircle, LockKeyhole } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

type Account = { name: string; email: string; role: string };

const EXTERNAL = ['Coordonnateur de projet (UGP)', 'Acteur de la dépense', 'Acteur des marchés publics (DGMP)', 'Ministère technique / MPD', 'Partenaire technique et financier'];

const field =
    'h-11 w-full rounded-md border border-dgf-line bg-white px-3 text-[0.95rem] text-dgf-ink outline-none transition-[border-color,box-shadow] placeholder:text-dgf-muted/70 focus:border-dgf-orange focus:ring-4 focus:ring-dgf-orange/15 aria-[invalid=true]:border-dgf-danger';

export default function Login({ status, canResetPassword, accounts = [] }: { status?: string; canResetPassword?: boolean; accounts?: Account[] }) {
    const { data, setData, post, processing, errors, reset } = useForm({ email: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [demo, setDemo] = useState('');
    const [entering, setEntering] = useState(false);

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post(route('login'), { onFinish: () => reset('password') });
    };

    const enter: FormEventHandler = (event) => {
        event.preventDefault();
        if (!demo) return;
        setEntering(true);
        router.post(route('login.enter'), { email: demo }, { onFinish: () => setEntering(false) });
    };

    return (
        <div className="relative isolate flex min-h-svh flex-col overflow-hidden bg-dgf-paper text-dgf-ink">
            <Head title="Connexion" />

            {/* Large screens: the financing model spans the whole viewport, the form floats in a calm centre.
                Below 1024 px: the whole model as an edge-to-edge band, fading into the page, the form overlapping it. */}
            <div className="absolute inset-0 -z-10">
                <div className="absolute inset-0 hidden lg:block">
                    <FinancingBackdrop />
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_30%_58%_at_50%_54%,rgba(255,252,248,0.97)_0%,rgba(255,252,248,0.9)_45%,rgba(255,252,248,0.35)_80%,rgba(255,252,248,0)_100%)]" />
                    <div className="absolute -top-40 left-1/2 h-80 w-[46rem] -translate-x-1/2 rounded-full bg-dgf-orange/10 blur-3xl" />
                </div>
                <div className="absolute inset-x-0 top-0 aspect-[16/9] lg:hidden">
                    <FinancingBackdrop />
                    <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(255,252,248,0)_55%,rgba(255,252,248,1)_100%)]" />
                </div>
            </div>

            <header className="flex items-center justify-between px-5 pt-5 md:px-10 md:pt-7">
                <div className="flex items-center gap-3 rounded-lg bg-white/80 py-1.5 pr-3 pl-1.5 backdrop-blur-sm">
                    <img src="/brand/dgf.png" alt="" className="h-9 w-auto" />
                    <div className="leading-tight">
                        <p className="font-serif text-[0.95rem] font-semibold">Direction Générale des Financements</p>
                        <p className="text-xs text-dgf-muted">République de Côte d’Ivoire · DSEPPP</p>
                    </div>
                </div>
            </header>

            <main className="flex flex-1 flex-col items-center px-4 pt-[34vw] pb-6 lg:justify-center lg:pt-6">
                <div className="mb-6 hidden max-w-xl text-center lg:block [@media(max-height:780px)]:hidden">
                    <p className="text-[0.8rem] font-semibold tracking-[0.12em] text-dgf-orange-ink uppercase">Plateforme de suivi des financements publics</p>
                    <p className="mt-2 font-serif text-[1.9rem] leading-tight font-semibold tracking-tight md:text-[2.15rem]">
                        Chaque financement, de la signature <span className="text-dgf-orange-ink">à la clôture.</span>
                    </p>
                </div>

                <section
                    aria-labelledby="login-title"
                    className="dgf-rise w-full max-w-[420px] rounded-xl border border-dgf-line bg-white/96 p-6 shadow-[0_1px_2px_rgba(32,39,51,0.06),0_28px_60px_-18px_rgba(140,70,0,0.28)] backdrop-blur-sm sm:p-8"
                >
                    <div className="mb-6 flex items-start justify-between gap-4">
                        <div>
                            <h1 id="login-title" className="font-serif text-2xl font-semibold tracking-tight">
                                Connexion
                            </h1>
                            <p className="mt-1 text-sm text-dgf-muted">Accès réservé aux agents habilités et aux contributeurs autorisés.</p>
                        </div>
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-dgf-orange-soft text-dgf-orange-ink">
                            <LockKeyhole className="size-[1.1rem]" />
                        </span>
                    </div>

                    {status && <p className="mb-4 rounded-md bg-dgf-green-soft px-3 py-2 text-sm text-dgf-green-ink">{status}</p>}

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
                                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-dgf-muted hover:text-dgf-ink"
                                >
                                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                </button>
                            </div>
                            <InputError id="password-error" message={errors.password} />
                        </div>
                        <button
                            type="submit"
                            disabled={processing}
                            className="mt-1 inline-flex h-11 items-center justify-center gap-2 rounded-md bg-dgf-orange text-[0.95rem] font-semibold text-dgf-ink transition-colors hover:bg-dgf-orange-deep disabled:opacity-70"
                        >
                            {processing && <LoaderCircle className="size-4 animate-spin" />}
                            {processing ? 'Connexion…' : 'Se connecter'}
                        </button>
                    </form>

                    <p className="mt-4 text-xs leading-relaxed text-dgf-muted">
                        Double authentification pour les profils de validation et d’administration. Session fermée après 30 minutes d’inactivité.
                    </p>

                    {accounts.length > 0 && (
                        <form onSubmit={enter} className="mt-5 border-t border-dashed border-dgf-line pt-4">
                            <label htmlFor="demo-profile" className="flex items-center gap-2 text-xs font-semibold">
                                <span className="rounded-sm bg-dgf-warn-soft px-1.5 py-0.5 text-dgf-warn">Démonstration</span>
                                Entrer avec un profil fictif
                            </label>
                            <div className="mt-2 flex gap-2">
                                <select
                                    id="demo-profile"
                                    value={demo}
                                    onChange={(e) => setDemo(e.target.value)}
                                    className="h-10 min-w-0 flex-1 rounded-md border border-dgf-line bg-dgf-paper px-2 text-sm outline-none focus:border-dgf-orange focus:ring-4 focus:ring-dgf-orange/15"
                                >
                                    <option value="">Choisir un profil…</option>
                                    <optgroup label="DGF / DSEPPP">
                                        {accounts.filter((a) => !EXTERNAL.includes(a.role)).map((a) => (
                                            <option key={a.email} value={a.email}>
                                                {a.role} — {a.name}
                                            </option>
                                        ))}
                                    </optgroup>
                                    <optgroup label="Contributeurs externes">
                                        {accounts.filter((a) => EXTERNAL.includes(a.role)).map((a) => (
                                            <option key={a.email} value={a.email}>
                                                {a.role} — {a.name}
                                            </option>
                                        ))}
                                    </optgroup>
                                </select>
                                <button
                                    type="submit"
                                    disabled={!demo || entering}
                                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-dgf-orange px-3 text-sm font-semibold text-dgf-orange-ink hover:bg-dgf-orange-soft disabled:border-dgf-line disabled:text-dgf-muted"
                                >
                                    {entering && <LoaderCircle className="size-4 animate-spin" />}
                                    Entrer
                                </button>
                            </div>
                        </form>
                    )}
                </section>
            </main>

            <footer className="flex flex-col gap-1 px-5 pb-5 text-[0.72rem] text-dgf-muted md:flex-row md:justify-between md:px-10 md:pb-6">
                <span>Direction Générale des Financements · Direction du Suivi et de l’Évaluation des Projets et Programmes</span>
                <span>Illustration : modèle de financement schématique, sans données réelles.</span>
            </footer>
        </div>
    );
}
