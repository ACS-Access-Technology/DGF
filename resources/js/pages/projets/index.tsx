import { CountUp } from '@/components/dgf/count-up';
import { btnLink } from '@/components/dgf/form';
import { ProjectCard, type ProjectRow } from '@/components/dgf/project-card';
import { Empty, ExecutionBar, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, useForm, usePage } from '@inertiajs/react';
import { Briefcase, Download, FileSpreadsheet, Plus, Upload } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';

type ImportResult = { created: string[]; errors: string[] };

type Props = {
    rows: ProjectRow[];
    summary: {
        projects: number;
        preparation: number;
        execution: number;
        risk: number;
        envelope: string;
        committed: string;
        disbursed: string;
        remaining: string;
        financial: string | null;
        physical: number | null;
        counterpart: string;
    };
    canCreate: boolean;
};

export default function ProjectsIndex({ rows, summary: s, canCreate }: Props) {
    const result = usePage<SharedData & { flash?: { import?: ImportResult | null } }>().props.flash?.import ?? null;
    const [importing, setImporting] = useState(false);
    return (
        <AppLayout breadcrumbs={[{ title: 'Projets', href: '/projets' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={Briefcase}
                    title="Portefeuille des projets"
                    meta={<>{s.projects} projet(s) dans votre périmètre · contre-valeur FCFA</>}
                />

                {/* Financing ribbon: one coloured band, not four cards (projects not yet closed) */}
                <section
                    aria-label="Chiffres clés du portefeuille"
                    className="grid grid-cols-[auto_minmax(0,1fr)] gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFF1E5] via-[#FFF6EE] to-[#EAF5EE] p-5 ring-1 ring-[#F2D3B4] dark:from-[#E98735]/15 dark:via-white/5 dark:to-[#27865B]/15 dark:ring-white/10"
                >
                    <div className="flex items-center gap-5">
                        <Ring value={s.financial === null ? null : Number(s.financial)} color="#E98735" label="Exécution financière" />
                        <Ring value={s.physical} color="#27865B" label="Exécution physique" sub="moyenne indicative" />
                    </div>
                    <div className="grid min-w-0 gap-3">
                        <div className="grid grid-cols-4 gap-3">
                            <Figure label="Financements" value={moneyShort(s.envelope)} />
                            <Figure label="Engagé" value={moneyShort(s.committed)} />
                            <Figure label="Décaissé" value={moneyShort(s.disbursed)} tone="green" />
                            <Figure label="Reste à décaisser" value={moneyShort(s.remaining)} />
                        </div>
                        <ExecutionBar ceiling={Number(s.envelope)} disbursed={Number(s.disbursed)} committed={Number(s.committed)} />
                        <div className="flex flex-wrap gap-2 text-xs">
                            <Chip>{s.projects} projets</Chip>
                            <Chip>{s.preparation} en préparation</Chip>
                            <Chip>{s.execution} en vigueur ou en exécution</Chip>
                            <Chip tone="alert">{s.risk} suspendus ou à risque</Chip>
                            {Number(s.counterpart) > 0 && (
                                <Chip tone="green">Conventions de contrepartie de l’État : {moneyShort(s.counterpart)} FCFA</Chip>
                            )}
                        </div>
                    </div>
                </section>

                {/* actions sit with the list they act on, not in the header band */}
                <div className="flex items-center justify-between gap-3">
                    <h2 className="dgf-eyebrow text-dgf-ink">Répertoire des projets</h2>
                    <div className="flex gap-2">
                        <a href="/projets?export=csv" className={btnLink('secondary')}>
                            <Download className="size-4" /> Exporter
                        </a>
                        {canCreate && (
                            <button type="button" className={btnLink('secondary')} aria-expanded={importing} onClick={() => setImporting((v) => !v)}>
                                <Upload className="size-4" /> Importer
                            </button>
                        )}
                        {canCreate && (
                            <Link href="/projets/creer" className={btnLink('green')}>
                                <Plus className="size-4" /> Nouveau projet
                            </Link>
                        )}
                    </div>
                </div>
                {canCreate && (importing || result) && <ImportPanel result={result} />}

                {rows.length === 0 ? (
                    <Empty>Aucun projet dans votre périmètre.</Empty>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {rows.map((row) => (
                            <ProjectCard key={row.id} row={row} />
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}

/** CSV import: one line = one project and its initial agreement, checked like the form; refused lines are listed. */
function ImportPanel({ result }: { result: ImportResult | null }) {
    const form = useForm<{ file: File | null }>({ file: null });
    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post('/projets/import', { forceFormData: true, preserveScroll: true, onSuccess: () => form.reset() });
    };
    return (
        <section className="dgf-panel grid gap-3 p-5" aria-label="Importer des projets">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="text-dgf-ink font-semibold">Importer des projets depuis un fichier</h3>
                    <p className="text-dgf-muted text-sm">
                        Une ligne par projet avec sa convention initiale, au format du modèle (CSV, ouvrable et enregistrable dans Excel). Chaque
                        ligne est contrôlée comme le formulaire.
                    </p>
                </div>
                <a href="/projets/import/modele" className={btnLink('ghost')}>
                    <FileSpreadsheet className="size-4" /> Télécharger le modèle
                </a>
            </div>
            <form onSubmit={submit} className="flex flex-wrap items-center gap-3">
                <input
                    type="file"
                    accept=".csv,text/csv"
                    aria-label="Fichier CSV des projets"
                    onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)}
                    className="text-sm file:mr-3 file:rounded-[15px] file:border-0 file:bg-[#FFF1E5] file:px-3 file:py-2 file:font-semibold file:text-[#9C5118]"
                />
                <button type="submit" disabled={!form.data.file || form.processing} className={btnLink('primary')}>
                    <Upload className="size-4" /> {form.processing ? 'Import en cours…' : 'Importer'}
                </button>
                {form.errors.file && <p className="text-dgf-danger text-sm">{form.errors.file}</p>}
            </form>
            {result && (
                <div role="status" className="grid gap-2 text-sm">
                    <p className={cn('font-semibold', result.created.length ? 'text-dgf-green-ink' : 'text-dgf-muted')}>
                        {result.created.length} projet(s) créé(s){result.created.length ? ` : ${result.created.join(', ')}` : ''}.
                    </p>
                    {result.errors.length > 0 && (
                        <div className="bg-dgf-danger-soft text-dgf-danger rounded-xl p-3">
                            <b>{result.errors.length} ligne(s) refusée(s) :</b>
                            <ul className="mt-1 list-disc pl-5">
                                {result.errors.map((e) => (
                                    <li key={e}>{e}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}

function Ring({ value, color, label, sub }: { value: number | null; color: string; label: string; sub?: string }) {
    const r = 34;
    const c = 2 * Math.PI * r;
    const v = value === null ? 0 : Math.min(value, 100) / 100;
    return (
        <figure className="flex flex-col items-center gap-1.5 text-center">
            <svg viewBox="0 0 84 84" className="size-24" role="img" aria-label={`${label} : ${pct(value, 1)}`}>
                <circle cx="42" cy="42" r={r} fill="none" className="stroke-white dark:stroke-white/10" strokeWidth="9" />
                <circle
                    cx="42"
                    cy="42"
                    r={r}
                    fill="none"
                    stroke={color}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${v * c} ${c}`}
                    transform="rotate(-90 42 42)"
                />
                <text x="42" y="47" textAnchor="middle" fontSize="16" fontWeight="700" className="fill-[#273142] dark:fill-white">
                    {value === null ? '—' : <CountUp svg value={`${Math.round(value)}%`} />}
                </text>
            </svg>
            <figcaption className="text-dgf-ink text-xs leading-tight font-semibold">
                {label}
                {sub && <span className="text-dgf-muted block font-normal">{sub}</span>}
            </figcaption>
        </figure>
    );
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: 'green' }) {
    return (
        <div className="min-w-0 rounded-2xl bg-white/80 px-3 py-2.5 dark:bg-white/5">
            <p className="text-dgf-muted text-[0.68rem] font-semibold tracking-wide uppercase">{label}</p>
            <p
                className={cn(
                    'dgf-num font-serif text-xl font-bold break-words',
                    tone === 'green' ? 'text-[#1F6E4A] dark:text-[#7ED3A6]' : 'text-dgf-ink',
                )}
            >
                <CountUp value={value} /> <span className="text-dgf-muted text-xs font-medium">FCFA</span>
            </p>
        </div>
    );
}

function Chip({ children, tone }: { children: ReactNode; tone?: 'alert' | 'green' }) {
    return (
        <span
            className={cn(
                'rounded-full px-2.5 py-1 font-semibold',
                tone === 'alert'
                    ? 'bg-dgf-danger-soft text-dgf-danger'
                    : tone === 'green'
                      ? 'bg-dgf-green-soft text-dgf-green-ink dark:bg-[#27865B]/20'
                      : 'text-dgf-ink bg-white/80 dark:bg-white/10',
            )}
        >
            {children}
        </span>
    );
}
