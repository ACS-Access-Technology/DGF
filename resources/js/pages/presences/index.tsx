import { Btn, Field, SelectInput, StatTile, TextInput } from '@/components/dgf/form';
import { DemoNotice, Empty, PageHead, Section, Tag } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import { CheckCircle2, Download, QrCode, UserCheck, Users } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

type Attendee = { id: number; name: string; organization: string | null; method: string; signed_at: string | null };
type Session = { id: number; title: string; body: string; starts_at: string; room: string | null; status: string; project: string | null; token: string; validated_at: string | null; attendees: Attendee[] };
type Props = { bodies: Record<string, string>; sessions: Session[]; can: { manage: boolean } };

const METHOD: Record<string, string> = { qr: 'QR code', compte: 'Compte', manuscrite: 'Feuille' };

export default function Attendance({ bodies, sessions, can }: Props) {
    const [selected, setSelected] = useState<number | null>(sessions.find((s) => s.attendees.length)?.id ?? sessions[0]?.id ?? null);
    const current = sessions.find((s) => s.id === selected) ?? null;
    const held = sessions.filter((s) => new Date(s.starts_at) < new Date());
    const signatures = sessions.reduce((a, s) => a + s.attendees.length, 0);
    const people = new Set(sessions.flatMap((s) => s.attendees.map((a) => a.name))).size;

    return (
        <AppLayout breadcrumbs={[{ title: 'Présences', href: '/presences' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={QrCode} eyebrow="Module 12 · Gestion des présences" title="Feuilles de présence numériques" meta="Émargement par QR code ou par compte, une signature par participant, feuille validée puis exportable." />
                <DemoNotice />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile icon={Users} label="Sessions" value={sessions.length} note={`${held.length} tenues`} />
                    <StatTile icon={UserCheck} label="Émargements" value={signatures} note={`${people} participants distincts`} tone="ink" />
                    <StatTile icon={CheckCircle2} label="Feuilles validées" value={sessions.filter((s) => s.validated_at).length} note="non modifiables" tone="green" />
                    <StatTile icon={QrCode} label="Par QR code" value={pct(signatures ? (sessions.flatMap((s) => s.attendees).filter((a) => a.method === 'qr').length / signatures) * 100 : null)} note="des émargements" />
                </div>

                <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
                    <Section title="Sessions" aside="issues du module Réunions">
                        <ul className="-my-1 grid gap-1.5">
                            {sessions.map((s) => (
                                <li key={s.id}>
                                    <button type="button" onClick={() => setSelected(s.id)} className={cn('w-full rounded-xl border p-2.5 text-left', selected === s.id ? 'border-[#E98735] bg-dgf-orange-wash' : 'border-transparent hover:bg-[#FAF9F6]')}>
                                        <span className="block text-sm leading-snug font-semibold break-words">{s.title}</span>
                                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-dgf-muted">
                                            {new Date(s.starts_at).toLocaleDateString('fr-FR')} · {bodies[s.body]} · {s.attendees.length} émargement(s)
                                            {s.validated_at && <span className="font-semibold text-dgf-green-ink">· validée</span>}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </Section>
                    {current ? <Sheet session={current} can={can} /> : <Empty>Aucune session.</Empty>}
                </div>
            </div>
        </AppLayout>
    );
}

function Sheet({ session: s, can }: { session: Session; can: Props['can'] }) {
    const form = useForm({ name: '', organization: '', method: 'manuscrite' });
    const link = `${window.location.origin}/presences/emargement/${s.token}`;
    // QR code computed in the browser from the link: no external QR service (sovereignty, works offline).
    const [qr, setQr] = useState('');
    useEffect(() => {
        QRCode.toDataURL(link, { margin: 1, width: 220, color: { dark: '#273142', light: '#FFFFFF' } }).then(setQr);
    }, [link]);
    return (
        <div className="flex min-w-0 flex-col gap-5">
            <Section title={s.title} aside={s.validated_at ? <Tag tone="done">Feuille validée</Tag> : <Tag tone="warn">Ouverte</Tag>}>
                <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_15rem]">
                    <div className="min-w-0">
                        {s.attendees.length === 0 ? (
                            <Empty>Aucun émargement.</Empty>
                        ) : (
                            <ol className="grid gap-1.5">
                                {s.attendees.map((a, i) => (
                                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F1EFEA] px-3 py-2 text-sm">
                                        <span className="min-w-0 flex-1">
                                            <span className="mr-2 font-mono text-xs text-dgf-muted">{String(i + 1).padStart(2, '0')}</span>
                                            <span className="font-medium break-words">{a.name}</span>
                                            {a.organization && <span className="text-xs text-dgf-muted"> · {a.organization}</span>}
                                        </span>
                                        <span className="shrink-0 text-xs text-dgf-muted">
                                            {METHOD[a.method] ?? a.method} · {a.signed_at ? new Date(a.signed_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—'}
                                        </span>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </div>
                    <div className="flex flex-col gap-2 rounded-2xl bg-[#FFF6EE] p-4 text-center">
                        {qr ? <img src={qr} alt={`QR code d’émargement : ${s.title}`} className="mx-auto w-40 rounded-lg bg-white p-1" /> : <QrCode className="mx-auto size-10 text-[#C9681E]" />}
                        <p className="text-xs font-semibold">QR code d’émargement (PRE-02)</p>
                        <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Lien d’émargement" className="w-full rounded-lg border border-[#F2D3B4] bg-white px-2 py-1 text-[0.65rem]" />
                        <p className="text-[0.68rem] text-dgf-muted">À afficher en QR code dans la salle ; chaque compte ne signe qu’une fois.</p>
                    </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#F1EFEA] pt-4">
                    <a href={`/presences/${s.id}/export`} className="dgf-btn inline-flex h-10 items-center gap-2 border border-[#E8E7E3] bg-white px-4 text-sm font-semibold hover:border-[#E98735]">
                        <Download className="size-4" /> Exporter la liste
                    </a>
                    {can.manage && !s.validated_at && s.attendees.length > 0 && (
                        <Btn variant="green" icon={CheckCircle2} onClick={() => router.post(`/presences/${s.id}/valider`, {}, { preserveScroll: true })}>
                            Valider la feuille
                        </Btn>
                    )}
                </div>
            </Section>
            {can.manage && !s.validated_at && (
                <Section title="Émarger un participant" aside="feuille papier ou compte">
                    <form
                        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem_auto] xl:items-end"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post(`/presences/${s.id}`, { preserveScroll: true, onSuccess: () => form.reset('name', 'organization') });
                        }}
                    >
                        <Field label="Nom et prénom" error={form.errors.name}>{(id) => <TextInput id={id} value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} />}</Field>
                        <Field label="Structure">{(id) => <TextInput id={id} value={form.data.organization} onChange={(e) => form.setData('organization', e.target.value)} />}</Field>
                        <Field label="Mode">
                            {(id) => (
                                <SelectInput id={id} value={form.data.method} onChange={(e) => form.setData('method', e.target.value)}>
                                    <option value="manuscrite">Feuille</option>
                                    <option value="compte">Compte</option>
                                </SelectInput>
                            )}
                        </Field>
                        <Btn type="submit" icon={UserCheck} busy={form.processing}>
                            Émarger
                        </Btn>
                    </form>
                </Section>
            )}
        </div>
    );
}
