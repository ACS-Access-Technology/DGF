import { EntryCanvas, EntrySurface } from '@/components/dgf/entry-canvas';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import { useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';

export default function Setup({ secret, otpauth }: { secret: string; otpauth: string }) {
    const form = useForm({ code: '' });
    return (
        <EntryCanvas title="Double authentification">
            <EntrySurface labelledBy="setup-title">
                <h1 id="setup-title" className="font-serif text-2xl font-semibold tracking-tight">
                    Double authentification
                </h1>
                <p className="mt-1 text-sm text-dgf-muted">Enregistrez cette clé dans votre application d’authentification, puis saisissez le code affiché.</p>
                <div className="mt-5 rounded-md border border-dgf-line bg-dgf-paper p-3">
                    <p className="text-[0.68rem] font-semibold tracking-[0.1em] text-dgf-muted uppercase">Clé secrète</p>
                    <p className="mt-1 font-mono text-sm break-all text-dgf-ink select-all">{secret}</p>
                    <p className="mt-2 text-[0.7rem] break-all text-dgf-muted select-all">{otpauth}</p>
                </div>
                <form
                    className="mt-5 flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post('/deux-facteurs/configurer');
                    }}
                >
                    <div className="grid gap-1.5">
                        <Label htmlFor="setup-code">Code à 6 chiffres</Label>
                        <input
                            id="setup-code"
                            value={form.data.code}
                            onChange={(event) => form.setData('code', event.target.value)}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            className="h-11 w-full rounded-md border border-dgf-line bg-white px-3 font-mono tracking-[0.3em] outline-none focus:border-dgf-orange focus:ring-4 focus:ring-dgf-orange/15"
                        />
                        <InputError message={form.errors.code} />
                    </div>
                    <button type="submit" disabled={form.processing} className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-dgf-orange font-semibold text-dgf-ink hover:bg-dgf-orange-deep disabled:opacity-70">
                        {form.processing && <LoaderCircle className="size-4 animate-spin" />}
                        Confirmer
                    </button>
                </form>
            </EntrySurface>
        </EntryCanvas>
    );
}
