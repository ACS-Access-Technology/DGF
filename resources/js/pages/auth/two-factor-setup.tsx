import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AuthLayout from '@/layouts/auth-layout';
import { useForm } from '@inertiajs/react';

export default function Setup({ secret, otpauth }: { secret: string; otpauth: string }) {
    const form = useForm({ code: '' });
    return (
        <AuthLayout title="Double facteur" description="Enrôlez une application d’authentification avant d’entrer.">
            <p className="text-sm break-all">{secret}</p>
            <p className="text-dgf-muted mt-2 text-xs break-all">{otpauth}</p>
            <form className="mt-4 flex gap-2" onSubmit={(event) => { event.preventDefault(); form.post('/deux-facteurs/configurer'); }}>
                <Input value={form.data.code} onChange={(event) => form.setData('code', event.target.value)} placeholder="Code à 6 chiffres" />
                <Button>Confirmer</Button>
            </form>
        </AuthLayout>
    );
}
