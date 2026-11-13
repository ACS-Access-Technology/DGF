import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AuthLayout from '@/layouts/auth-layout';
import { Head, useForm } from '@inertiajs/react';

export default function Challenge({ demoCode }: { demoCode?: string | null }) {
    const form = useForm({ code: '' });
    return (
        <AuthLayout title="Vérification" description="Saisissez le code de votre application d’authentification.">
            <Head title="Vérification" />
            <form className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); form.post('/deux-facteurs'); }}>
                <Input value={form.data.code} onChange={(event) => form.setData('code', event.target.value)} autoFocus />
                <InputError message={form.errors.code} />
                <Button>Continuer</Button>
            </form>
            {demoCode && <p className="text-dgf-muted mt-3 text-xs">Code de vérification : {demoCode}</p>}
        </AuthLayout>
    );
}
