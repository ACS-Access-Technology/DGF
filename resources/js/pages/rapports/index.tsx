import { Btn, Field, SelectInput, StatTile, TextInput } from '@/components/dgf/form';
import { CountUp } from '@/components/dgf/count-up';
import { DemoNotice, Empty, PageHead, Section, Tag } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, moneyShort, pct, statusLabel } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import { CheckCircle2, FileBarChart2, FileDown, FileSpreadsheet, FilePlus2, FileText, Printer, Send } from 'lucide-react';
import { useState } from 'react';

type Payload = {
    generated_at: string;
    projects: { code: string; title: string; status: string; envelope: number; disbursed: number; rate: string | null; physical: number | null; recommendations: string | null; risks: string[] }[];
    totals: { projects: number; envelope: number; disbursed: number; rate: number | null };
};
type Report = {
    id: number;
    template: string;
    title: string;
    period: string;
    status: 'brouillon' | 'soumis' | 'valide' | 'rejete';
    analysis: string | null;
    decision_reason: string | null;
    payload: Payload;
    created_at: string;
    project: { id: number; code: string } | null;
    author: { name: string } | null;
    validator: { name: string } | null;
    document_id: number | null;
};
type Props = { templates: Record<string, string>; reports: Report[]; projects: { id: number; code: string; title: string }[]; can: { create: boolean; update: boolean; validate: boolean } };

const STATUS: Record<Report['status'], { label: string; tone: 'neutral' | 'warn' | 'done' | 'danger' }> = {
    brouillon: { label: 'Brouillon', tone: 'neutral' },
    soumis: { label: 'Soumis à validation', tone: 'warn' },
    valide: { label: 'Validé et archivé', tone: 'done' },
    rejete: { label: 'Rejeté', tone: 'danger' },
};
const now = new Date();
const PERIODS = {
    mensuel: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
    trimestriel: `${now.getFullYear()}-T${Math.floor(now.getMonth() / 3) + 1}`,
    annuel: String(now.getFullYear()),
};

export default function Reports({ templates, reports, projects, can }: Props) {
    const [selected, setSelected] = useState<number | null>(reports[0]?.id ?? null);
    const current = reports.find((r) => r.id === selected) ?? null;
    const form = useForm({ template: 'portefeuille', period: PERIODS.mensuel, project_id: '' });

    return (
        <AppLayout breadcrumbs={[{ title: 'Rapports', href: '/rapports' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={FileBarChart2} eyebrow="Module 11 · Génération automatique des rapports" title="Rapports de suivi" meta="Pré-remplis à partir des données de la plateforme, commentés, validés puis archivés dans la GED." />
                <DemoNotice />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile icon={FileText} label="Rapports" value={reports.length} note="dans votre périmètre" />
                    <StatTile icon={Send} label="À valider" value={reports.filter((r) => r.status === 'soumis').length} note="DG, Directeur, Sous-directeur" tone="ink" />
                    <StatTile icon={CheckCircle2} label="Validés" value={reports.filter((r) => r.status === 'valide').length} note="archivés automatiquement en GED" tone="green" />
                    <StatTile icon={FileBarChart2} label="Modèles" value={Object.keys(templates).length} note="RAP-01" />
                </div>

                <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
                    <div className="flex min-w-0 flex-col gap-5">
                        {can.create && (
                            <Section title="Générer un rapport" aside="RAP-03 à RAP-05">
                                <form
                                    className="grid gap-3"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        form.post('/rapports', { preserveScroll: true });
                                    }}
                                >
                                    <Field label="Modèle" error={form.errors.template}>
                                        {(id) => (
                                            <SelectInput id={id} value={form.data.template} onChange={(e) => form.setData('template', e.target.value)}>
                                                {Object.entries(templates).map(([k, v]) => (
                                                    <option key={k} value={k}>
                                                        {v}
                                                    </option>
                                                ))}
                                            </SelectInput>
                                        )}
                                    </Field>
                                    {form.data.template === 'projet' && (
                                        <Field label="Projet" error={form.errors.project_id}>
                                            {(id) => (
                                                <SelectInput id={id} value={form.data.project_id} onChange={(e) => form.setData('project_id', e.target.value)}>
                                                    <option value="">Choisir…</option>
                                                    {projects.map((p) => (
                                                        <option key={p.id} value={p.id}>
                                                            {p.code}
                                                        </option>
                                                    ))}
                                                </SelectInput>
                                            )}
                                        </Field>
                                    )}
                                    <Field label="Période" hint="AAAA-MM (mensuel), AAAA-T1 à T4 (trimestriel), AAAA (annuel)" error={form.errors.period}>
                                        {(id) => <TextInput id={id} value={form.data.period} onChange={(e) => form.setData('period', e.target.value)} />}
                                    </Field>
                                    <div className="flex flex-wrap gap-1.5">
                                        {Object.entries(PERIODS).map(([k, v]) => (
                                            <button key={k} type="button" onClick={() => form.setData('period', v)} className={cn('px-2.5 py-1 text-xs font-semibold', form.data.period === v ? 'bg-[#E98735] text-[#273142]' : 'bg-[#F1EFEA] text-dgf-muted')}>
                                                {k}
                                            </button>
                                        ))}
                                    </div>
                                    <Btn type="submit" icon={FilePlus2} busy={form.processing}>
                                        Générer
                                    </Btn>
                                </form>
                            </Section>
                        )}
                        <Section title="Historique" aside={`${reports.length}`}>
                            {reports.length === 0 ? (
                                <Empty>Aucun rapport généré.</Empty>
                            ) : (
                                <ul className="-my-1 grid gap-1.5">
                                    {reports.map((r) => (
                                        <li key={r.id}>
                                            <button type="button" onClick={() => setSelected(r.id)} className={cn('w-full rounded-xl border p-2.5 text-left', selected === r.id ? 'border-[#E98735] bg-dgf-orange-wash' : 'border-transparent hover:bg-[#FAF9F6]')}>
                                                <span className="block text-sm leading-snug font-semibold break-words">{r.title}</span>
                                                <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-dgf-muted">
                                                    <Tag tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Tag>
                                                    {date(r.created_at)}
                                                </span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Section>
                    </div>
                    {current ? <Preview report={current} can={can} /> : <Empty>Sélectionnez un rapport.</Empty>}
                </div>
            </div>
        </AppLayout>
    );
}

function Preview({ report: r, can }: { report: Report; can: Props['can'] }) {
    const submit = useForm({ analysis: r.analysis ?? '' });
    const t = r.payload.totals;
    return (
        <div className="flex min-w-0 flex-col gap-5">
            <Section
                title="Aperçu"
                aside={
                    <span className="flex flex-wrap gap-1.5">
                        <a href={`/rapports/${r.id}/export/pdf`} target="_blank" rel="noreferrer" className="dgf-btn inline-flex items-center gap-1 bg-[#F1EFEA] px-2.5 py-1 text-xs font-semibold text-dgf-ink hover:bg-[#FFF1E5]">
                            <Printer className="size-3.5" /> PDF
                        </a>
                        <a href={`/rapports/${r.id}/export/word`} className="dgf-btn inline-flex items-center gap-1 bg-[#F1EFEA] px-2.5 py-1 text-xs font-semibold text-dgf-ink hover:bg-[#FFF1E5]">
                            <FileDown className="size-3.5" /> Word
                        </a>
                        <a href={`/rapports/${r.id}/export/excel`} className="dgf-btn inline-flex items-center gap-1 bg-[#F1EFEA] px-2.5 py-1 text-xs font-semibold text-dgf-ink hover:bg-[#FFF1E5]">
                            <FileSpreadsheet className="size-3.5" /> Excel
                        </a>
                    </span>
                }
            >
                <p className="font-serif text-xl font-bold break-words">{r.title}</p>
                <p className="mt-1 text-sm text-dgf-muted">
                    Période {r.period} · généré par {r.author?.name.replace(/\s*\(démonstration\)/u, '') ?? '—'} le {date(r.payload.generated_at)}
                    {r.validator && r.status === 'valide' && ` · validé par ${r.validator.name.replace(/\s*\(démonstration\)/u, '')}`}
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                    {[
                        ['Projets', String(t.projects)],
                        ['Enveloppe', `${moneyShort(t.envelope)} FCFA`],
                        ['Décaissé', `${moneyShort(t.disbursed)} FCFA`],
                        ['Taux', pct(t.rate, 1)],
                    ].map(([l, v]) => (
                        <div key={l} className="rounded-xl bg-[#FAF9F6] p-3">
                            <p className="text-[0.68rem] font-semibold text-dgf-muted uppercase">{l}</p>
                            <p className="dgf-num font-serif text-lg font-bold break-words"><CountUp value={v} /></p>
                        </div>
                    ))}
                </div>
                <div className="-mx-5 mt-4 overflow-x-auto">
                    <table className="w-full min-w-[640px] text-sm">
                        <thead>
                            <tr className="border-y border-[#E8E7E3] bg-[#FAF9F6] text-left text-[0.68rem] tracking-wide text-dgf-muted uppercase">
                                <th className="px-5 py-2">Projet</th>
                                <th className="px-3 py-2">Statut</th>
                                <th className="px-3 py-2 text-right">Enveloppe</th>
                                <th className="px-3 py-2 text-right">Décaissé</th>
                                <th className="px-5 py-2 text-right">Physique</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1EFEA]">
                            {r.payload.projects.map((p) => (
                                <tr key={p.code}>
                                    <td className="max-w-72 px-5 py-2">
                                        <span className="block font-mono text-xs text-dgf-muted">{p.code}</span>
                                        <span className="block break-words">{p.title}</span>
                                    </td>
                                    <td className="px-3 py-2 text-xs">{statusLabel(p.status)}</td>
                                    <td className="dgf-num px-3 py-2 text-right">{moneyShort(p.envelope)}</td>
                                    <td className="dgf-num px-3 py-2 text-right">{pct(p.rate)}</td>
                                    <td className="dgf-num px-5 py-2 text-right">{pct(p.physical)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Section>

            <Section title="Analyse et validation" aside={<Tag tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Tag>}>
                {r.decision_reason && <p className="mb-3 rounded-xl bg-dgf-danger-soft p-3 text-sm text-dgf-danger">Motif du rejet : {r.decision_reason}</p>}
                {['brouillon', 'rejete'].includes(r.status) && can.create ? (
                    <form
                        className="grid gap-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            submit.post(`/rapports/${r.id}/soumettre`, { preserveScroll: true });
                        }}
                    >
                        <Field label="Commentaire d’analyse (RAP-06)" error={submit.errors.analysis}>
                            {(id) => <textarea id={id} rows={4} value={submit.data.analysis} onChange={(e) => submit.setData('analysis', e.target.value)} className="w-full rounded-xl border border-[#E3E1DC] bg-[#FAF9F6] p-3 text-sm outline-none focus:border-[#E98735]" />}
                        </Field>
                        <Btn type="submit" icon={Send} busy={submit.processing}>
                            Soumettre à validation
                        </Btn>
                    </form>
                ) : (
                    <p className="text-sm whitespace-pre-line text-dgf-ink">{r.analysis || 'Aucune analyse.'}</p>
                )}
                {r.status === 'soumis' && can.validate && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-[#F1EFEA] pt-4">
                        <Btn variant="green" icon={CheckCircle2} onClick={() => router.post(`/rapports/${r.id}/decision`, { decision: 'valide' }, { preserveScroll: true })}>
                            Valider et archiver
                        </Btn>
                        <Btn
                            variant="danger"
                            onClick={() => {
                                const reason = window.prompt('Motif du rejet (obligatoire)');
                                if (reason) router.post(`/rapports/${r.id}/decision`, { decision: 'rejete', reason }, { preserveScroll: true });
                            }}
                        >
                            Rejeter
                        </Btn>
                    </div>
                )}
                {r.document_id && (
                    <a href={`/documents/${r.document_id}`} className="dgf-link mt-3 inline-block text-sm">
                        Voir l’exemplaire archivé dans la GED →
                    </a>
                )}
            </Section>
        </div>
    );
}
