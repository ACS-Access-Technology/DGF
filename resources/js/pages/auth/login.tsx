import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Head, router, useForm } from '@inertiajs/react';
import { FormEventHandler, useState } from 'react';

type Account = { name: string; email: string; role: string };

export default function Login({ status, accounts = [] }: { status?: string; accounts?: Account[] }) {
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

    return (
        <div className="grid min-h-svh lg:grid-cols-[1.15fr_0.85fr]">
            <Head title="Connexion" />
            <section
                className="relative hidden overflow-hidden bg-cover bg-center lg:block"
                style={{ backgroundImage: 'url(/brand/login-bg.svg)' }}
            >
                <div className="absolute inset-0 bg-gradient-to-t from-[#063D2C]/80 via-[#1F2937]/35 to-transparent" />
                <div className="relative flex h-full flex-col justify-between p-10 text-white">
                    <img src="/brand/dgf.png" alt="Direction Générale des Financements" className="h-20 w-20 rounded-full bg-white object-contain p-1" />
                    <div>
                        <p className="text-sm tracking-[0.2em] uppercase">Côte d'Ivoire</p>
                        <h1 className="mt-3 max-w-xl text-4xl font-semibold">Direction Générale des Financements</h1>
                        <p className="mt-4 max-w-md text-sm text-white/90">Suivi des projets et programmes. Direction du Suivi et de l’Évaluation des Performances et des Projets et Programmes.</p>
                    </div>
                </div>
            </section>
            <section className="bg-dgf-ivory flex flex-col overflow-y-auto px-6 py-8">
                <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
                    <div className="mb-6 lg:hidden">
                        <img src="/brand/dgf.png" alt="" className="mb-3 h-14 w-14" />
                        <p className="text-dgf-ink text-lg font-semibold">Direction Générale des Financements</p>
                    </div>
                    <h2 className="text-dgf-ink text-2xl font-semibold">Connexion</h2>
                    <p className="text-dgf-muted mt-1 text-sm">Choisissez un profil pour entrer directement.</p>
                    <div className="mt-5 grid gap-2">
                        {accounts.map((account) => (
                            <button
                                key={account.email}
                                type="button"
                                disabled={entering !== null}
                                onClick={() => enter(account.email)}
                                className="border-dgf-line hover:border-dgf-orange hover:bg-dgf-orange-soft flex items-center gap-3 rounded-lg border bg-white px-3 py-2 text-left"
                            >
                                <span className="bg-dgf-orange flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white">
                                    {account.name.slice(0, 1)}
                                </span>
                                <span className="min-w-0">
                                    <span className="text-dgf-ink block truncate text-sm font-medium">{account.role}</span>
                                    <span className="text-dgf-muted block truncate text-xs">{account.name} · {account.email}</span>
                                </span>
                            </button>
                        ))}
                    </div>
                    <form className="mt-6 flex flex-col gap-3 border-t pt-5" onSubmit={submit}>
                        <div className="grid gap-1">
                            <Label htmlFor="email">Adresse électronique</Label>
                            <Input id="email" type="email" required value={data.email} onChange={(event) => setData('email', event.target.value)} />
                            <InputError message={errors.email} />
                        </div>
                        <div className="grid gap-1">
                            <Label htmlFor="password">Mot de passe</Label>
                            <Input id="password" type="password" required value={data.password} onChange={(event) => setData('password', event.target.value)} />
                            <InputError message={errors.password} />
                        </div>
                        <Button type="submit" disabled={processing}>Se connecter</Button>
                        {status && <p className="text-dgf-green text-sm">{status}</p>}
                    </form>
                </div>
            </section>
        </div>
    );
}
