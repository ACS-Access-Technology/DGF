import { EntryCanvas, EntrySurface } from '@/components/dgf/entry-canvas';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import { router, useForm } from '@inertiajs/react';
import { LoaderCircle, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';

export default function Challenge({ demoCode }: { demoCode?: string | null }) {
    const form = useForm({ code: '' });

    // A TOTP code changes every 30 s: keep the demo hint current instead of showing a code that has expired.
    useEffect(() => {
        if (!demoCode) return;
        const timer = window.setInterval(() => router.reload({ only: ['demoCode'] }), 15000);
        return () => window.clearInterval(timer);
    }, [demoCode]);

    return (
        <EntryCanvas title="Vérification">
            <EntrySurface labelledBy="otp-title">
                <div className="mb-5 flex items-start justify-between gap-4">
                    <div>
                        <h1 id="otp-title" className="font-serif text-2xl font-semibold tracking-tight">
                            Vérification
                        </h1>
                        <p className="mt-1 text-sm text-dgf-muted">Votre profil exige une double authentification. Saisissez le code à 6 chiffres de votre application.</p>
                    </div>
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-dgf-green-soft text-dgf-green-ink">
                        <ShieldCheck className="size-[1.1rem]" />
                    </span>
                </div>
                <form
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post('/deux-facteurs');
                    }}
                >
                    <div className="grid gap-1.5">
                        <Label htmlFor="code">Code de vérification</Label>
                        <input
                            id="code"
                            value={form.data.code}
                            onChange={(event) => form.setData('code', event.target.value)}
                            autoFocus
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={8}
                            aria-invalid={form.errors.code ? true : undefined}
                            aria-describedby={form.errors.code ? 'code-error' : undefined}
                            className="h-12 w-full rounded-md border border-dgf-line bg-white px-3 text-center font-mono text-xl tracking-[0.4em] text-dgf-ink outline-none focus:border-dgf-orange focus:ring-4 focus:ring-dgf-orange/15"
                        />
                        <InputError id="code-error" message={form.errors.code} />
                    </div>
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-dgf-orange font-semibold text-dgf-ink hover:bg-dgf-orange-deep disabled:opacity-70"
                    >
                        {form.processing && <LoaderCircle className="size-4 animate-spin" />}
                        Continuer
                    </button>
                </form>
                {demoCode && (
                    <p className="mt-4 flex items-center justify-between rounded-md bg-dgf-warn-soft px-3 py-2 text-xs text-dgf-warn">
                        <span>Démonstration : code actuel</span>
                        <button type="button" onClick={() => form.setData('code', demoCode)} className="font-mono text-sm font-bold tracking-[0.2em] underline-offset-4 hover:underline" title="Utiliser ce code">
                            {demoCode}
                        </button>
                    </p>
                )}
            </EntrySurface>
        </EntryCanvas>
    );
}
