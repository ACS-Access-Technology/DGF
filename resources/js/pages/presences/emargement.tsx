import { Btn } from '@/components/dgf/form';
import { PageHead, Section } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date } from '@/lib/dgf';
import { useForm } from '@inertiajs/react';
import { QrCode, UserCheck } from 'lucide-react';

type Props = { meeting: { title: string; starts_at: string | null; room: string | null }; token: string; signed: boolean; closed: boolean };

export default function Emargement({ meeting, token, signed, closed }: Props) {
    const form = useForm({});

    return (
        <AppLayout breadcrumbs={[{ title: 'Émargement', href: `/presences/emargement/${token}` }]}>
            <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-5 md:py-8">
                <PageHead icon={QrCode} eyebrow="Module 12 · Émargement" title={meeting.title} meta={[date(meeting.starts_at), meeting.room].filter(Boolean).join(' · ')} />
                <Section title="Confirmer ma présence">
                    {closed ? (
                        <p className="text-sm">La feuille de présence est validée : elle n’accepte plus de signature.</p>
                    ) : signed ? (
                        <p className="text-sm">Votre présence est déjà enregistrée pour cette réunion.</p>
                    ) : (
                        <form onSubmit={(e) => { e.preventDefault(); form.post(`/presences/emargement/${token}`); }} className="flex flex-col items-start gap-3">
                            <p className="text-sm">Votre signature sera ajoutée à la feuille de présence de cette réunion.</p>
                            <Btn type="submit" icon={UserCheck} busy={form.processing}>Signer la feuille</Btn>
                        </form>
                    )}
                </Section>
            </div>
        </AppLayout>
    );
}
