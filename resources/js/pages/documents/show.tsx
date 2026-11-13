import { Btn, Field, TextInput } from '@/components/dgf/form';
import { PageHead, Section } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { useForm, usePage } from '@inertiajs/react';
import { BadgeCheck, Check, Copy, Download, FileText, History, Link2, ShieldAlert, ShieldCheck, Upload } from 'lucide-react';
import { useState } from 'react';

type Version = { id: number; version_label: string; original_name: string; mime: string | null; size: number; hash: string; created_at: string };
type Props = {
    document: {
        id: number;
        title: string;
        category: string;
        folder: string;
        confidentiality: string;
        keywords: string | null;
        retention_years: number | null;
        archive_state: string;
        scan_status: string;
        validated_at: string | null;
        share_until: string | null;
        project: { id: number; code: string; title: string } | null;
        versions: Version[];
    };
    canUpdate: boolean;
    previewable: boolean;
};

const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);

export default function DocumentShow({ document: d, canUpdate, previewable }: Props) {
    const { flash } = usePage<SharedData & { flash?: { share_url?: string | null } }>().props;
    const version = useForm({ version_label: d.versions.some((v) => v.version_label === 'VF') ? `V${d.versions.length + 1}` : 'VF', file: null as File | null });
    const share = useForm({ days: 7 });
    const [copied, setCopied] = useState(false);
    const latest = d.versions.at(-1);
    const sealed = latest?.version_label === 'VF';

    return (
        <AppLayout breadcrumbs={[{ title: 'Documents', href: '/documents' }, { title: d.title, href: `/documents/${d.id}` }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={FileText}
                    eyebrow={`GED · ${d.category.replace(/_/g, ' ')}`}
                    title={d.title}
                    meta={<span className="font-mono text-xs">{d.folder}</span>}
                    actions={
                        latest && (
                            <a href={`/versions/${latest.id}/fichier`} className="dgf-btn inline-flex h-10 items-center gap-2 bg-white/90 px-4 text-sm font-semibold text-dgf-ink hover:bg-white">
                                <Download className="size-4" /> Télécharger {latest.version_label}
                            </a>
                        )
                    }
                />

                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
                    <Section title="Prévisualisation" aside="GED-08 · sans téléchargement">
                        {previewable && latest ? (
                            <iframe title={`Prévisualisation de ${d.title}`} className="h-[68vh] w-full rounded-2xl border border-[#F0E5D6] bg-white" src={`/versions/${latest.id}/fichier`} />
                        ) : (
                            <div className="flex h-72 flex-col items-center justify-center gap-2 rounded-2xl bg-[#FFFBF6] text-center text-sm text-dgf-muted">
                                <FileText className="size-10 text-[#D9C3A5]" />
                                Format non prévisualisable dans le navigateur. Utilisez le téléchargement.
                            </div>
                        )}
                    </Section>

                    <div className="flex flex-col gap-5">
                        <Section title="Fiche du document" aside="GED-05">
                            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                                <dt className="text-dgf-muted">Projet</dt>
                                <dd className="font-medium">{d.project ? `${d.project.code}` : 'Institutionnel'}</dd>
                                <dt className="text-dgf-muted">Confidentialité</dt>
                                <dd className="capitalize">{d.confidentiality}</dd>
                                <dt className="text-dgf-muted">Conservation</dt>
                                <dd>{d.retention_years ? `${d.retention_years} ans` : '—'} · archive {d.archive_state}</dd>
                                <dt className="text-dgf-muted">Mots-clés</dt>
                                <dd>{d.keywords || '—'}</dd>
                                <dt className="text-dgf-muted">Statut</dt>
                                <dd>
                                    {sealed ? (
                                        <span className="inline-flex items-center gap-1 font-semibold text-dgf-green-ink">
                                            <BadgeCheck className="size-4" /> Version finale scellée
                                        </span>
                                    ) : (
                                        'Version de travail'
                                    )}
                                </dd>
                            </dl>
                            <p className="mt-3 flex items-start gap-2 rounded-xl bg-dgf-warn-soft p-2.5 text-xs text-dgf-warn">
                                <ShieldAlert className="mt-0.5 size-3.5 shrink-0" /> Contrôle antivirus simulé (démonstration) : aucune analyse réelle n’est effectuée (GED-09).
                            </p>
                        </Section>

                        <Section title="Versions" aside={<span className="inline-flex items-center gap-1"><History className="size-3.5" /> GED-04 · toutes conservées</span>}>
                            <ol className="relative grid gap-3 border-l-2 border-[#F4ECE1] pl-5">
                                {[...d.versions].reverse().map((v, i) => (
                                    <li key={v.id} className="relative">
                                        <span aria-hidden className={cn('absolute top-1 -left-[1.72rem] flex size-5 items-center justify-center rounded-full text-[0.55rem] font-black text-white ring-4 ring-white', v.version_label === 'VF' ? 'bg-dgf-green' : i === 0 ? 'bg-[#E8822E]' : 'bg-[#D9C3A5]')}>
                                            {v.version_label === 'VF' ? '✓' : ''}
                                        </span>
                                        <div className="flex items-baseline justify-between gap-2">
                                            <a href={`/versions/${v.id}/fichier`} className="font-semibold text-[#9A4C14] hover:underline">
                                                {v.version_label}
                                            </a>
                                            <span className="text-xs text-dgf-muted">{date(v.created_at)} · {kb(v.size)}</span>
                                        </div>
                                        <p className="truncate text-xs text-dgf-muted">{v.original_name}</p>
                                        <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[0.65rem] text-dgf-green-ink" title={v.hash}>
                                            <ShieldCheck className="size-3" /> SHA-256 {v.hash.slice(0, 16)}…
                                        </p>
                                    </li>
                                ))}
                            </ol>
                            {canUpdate && (
                                <form
                                    className="mt-4 grid gap-2 border-t border-[#F4ECE1] pt-4"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        version.post(`/documents/${d.id}/versions`, { forceFormData: true, preserveScroll: true, onSuccess: () => version.reset('file') });
                                    }}
                                >
                                    <div className="grid grid-cols-[90px_1fr] gap-2">
                                        <TextInput aria-label="Libellé de version" value={version.data.version_label} onChange={(e) => version.setData('version_label', e.target.value)} />
                                        <input aria-label="Fichier de la nouvelle version" type="file" onChange={(e) => version.setData('file', e.target.files?.[0] ?? null)} className="text-xs file:mr-2 file:rounded-[15px] file:border-0 file:bg-dgf-orange-soft file:px-3 file:py-2 file:font-semibold file:text-[#9A4C14]" />
                                    </div>
                                    {version.errors.file && <p className="text-xs text-dgf-danger">{version.errors.file}</p>}
                                    <Btn type="submit" variant="secondary" icon={Upload} busy={version.processing} disabled={!version.data.file}>
                                        Ajouter la version
                                    </Btn>
                                </form>
                            )}
                        </Section>

                        <Section title="Partage interne" aside="GED-11 · lien à durée limitée">
                            <form
                                className="grid grid-cols-[1fr_auto] items-end gap-2"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    share.post(`/documents/${d.id}/partage`, { preserveScroll: true });
                                }}
                            >
                                <Field label="Validité (jours, 1 à 90)" error={share.errors.days}>
                                    {(id) => <TextInput id={id} type="number" min={1} max={90} value={share.data.days} onChange={(e) => share.setData('days', Number(e.target.value))} />}
                                </Field>
                                <Btn type="submit" variant="green" icon={Link2} busy={share.processing}>
                                    Générer
                                </Btn>
                            </form>
                            {flash?.share_url && (
                                <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#BFE3CD] bg-dgf-green-soft p-2">
                                    <code className="min-w-0 flex-1 truncate text-xs text-dgf-green-ink">{flash.share_url}</code>
                                    <button
                                        type="button"
                                        aria-label="Copier le lien"
                                        onClick={() => {
                                            navigator.clipboard?.writeText(flash.share_url ?? '');
                                            setCopied(true);
                                        }}
                                        className="bg-white p-2 text-dgf-green-ink shadow-sm"
                                    >
                                        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                                    </button>
                                </div>
                            )}
                            {d.share_until && <p className="mt-2 text-xs text-dgf-muted">Lien actif jusqu’au {date(d.share_until)}. Accès soumis aux habilitations du destinataire.</p>}
                        </Section>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
