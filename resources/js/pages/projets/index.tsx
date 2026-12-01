import { CountUp } from '@/components/dgf/count-up';
import { btnLink } from '@/components/dgf/form';
import { ProjectGrid, type ProjectRow } from '@/components/dgf/project-card';
import { ModuleTabs } from '@/components/dgf/module-tabs';
import { Empty, ExecutionBar, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, moneyShort, pct, statusLabel } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, useForm, usePage } from '@inertiajs/react';
import { Briefcase, Download, FileSpreadsheet, Grid2X2, Plus, Table2, Upload } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';

type ImportResult = { created: string[]; errors: string[] };
type ListRow = ProjectRow & { state: 'critique' | 'retard' | 'surveiller' | 'delais'; donors: string[]; next: { date: string; label: string } | null };

type Props = {
    rows: ListRow[];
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
                <ModuleTabs module="projets" />

                {/* Financing ribbon: one coloured band, not four cards (projects not yet closed) */}
                <section
                    aria-label="Chiffres clés du portefeuille"
                    className="dgf-panel grid grid-cols-[auto_minmax(0,1fr)] gap-6 overflow-hidden p-5"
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

                {rows.length === 0 ? <Empty>Aucun projet dans votre périmètre.</Empty> : <ProjectBrowser rows={rows} />}
            </div>
        </AppLayout>
    );
}

const STATE: Record<ListRow['state'], { label: string; cls: string }> = {
    critique: { label: 'Retard critique', cls: 'bg-[#FDECEA] text-[#B42318] dark:bg-[#3D1714] dark:text-[#FF8A80]' },
    retard: { label: 'En retard', cls: 'bg-[#FFE6D1] text-[#9C5118] dark:bg-[#3B2614] dark:text-[#FFB36B]' },
    surveiller: { label: 'À surveiller', cls: 'bg-[#FFF4E8] text-[#9C5118] ring-1 ring-[#F3B27A] dark:bg-[#2A1D12] dark:text-[#FFB36B]' },
    delais: { label: 'Dans les délais', cls: 'bg-[#EAF5EE] text-[#1F6E4A] dark:bg-[#11301F] dark:text-[#6FDC9F]' },
};
const FILTERS = [
    { key: 'tous', label: 'Tous' },
    { key: 'retard', label: 'En retard' },
    { key: 'surveiller', label: 'À surveiller' },
    { key: 'delais', label: 'Dans les délais' },
] as const;

/** Cards of the static mock-up, with the dense register kept one click away. */
function ProjectBrowser({ rows }: { rows: ListRow[] }) {
    const [view, setView] = useState<'cartes' | 'tableau'>('cartes');
    return (
        <div className="flex flex-col gap-3">
            <div className="flex justify-end gap-1" role="group" aria-label="Présentation">
                <button type="button" aria-pressed={view === 'cartes'} onClick={() => setView('cartes')} className={cn('inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 text-xs font-semibold', view === 'cartes' ? 'bg-[#273142] text-white' : 'bg-white text-[#5F6B7C] ring-1 ring-[#DFE2E7]')}>
                    <Grid2X2 className="size-3.5" /> Cartes
                </button>
                <button type="button" aria-pressed={view === 'tableau'} onClick={() => setView('tableau')} className={cn('inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 text-xs font-semibold', view === 'tableau' ? 'bg-[#273142] text-white' : 'bg-white text-[#5F6B7C] ring-1 ring-[#DFE2E7]')}>
                    <Table2 className="size-3.5" /> Tableau
                </button>
            </div>
            {view === 'cartes' ? <ProjectGrid rows={rows} /> : <ProjectTable rows={rows} />}
        </div>
    );
}

/** List of the static mock-up: state of each project, its next deadline and what is disbursed, filtered by state. */
function ProjectTable({ rows }: { rows: ListRow[] }) {
    const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('tous');
    const order = { critique: 0, retard: 1, surveiller: 2, delais: 3 };
    const match = (r: ListRow) => filter === 'tous' || (filter === 'retard' ? ['retard', 'critique'].includes(r.state) : r.state === filter);
    const count = (k: (typeof FILTERS)[number]['key']) => rows.filter((r) => k === 'tous' || (k === 'retard' ? ['retard', 'critique'].includes(r.state) : r.state === k)).length;
    const shown = rows.filter(match).sort((a, b) => order[a.state] - order[b.state] || a.code.localeCompare(b.code));
    return (
        <section className="dgf-panel px-6 py-5">
            <div role="tablist" aria-label="Filtrer par état" className="flex flex-wrap gap-1.5">
                {FILTERS.map((f) => (
                    <button
                        key={f.key}
                        type="button"
                        role="tab"
                        aria-selected={filter === f.key}
                        onClick={() => setFilter(f.key)}
                        className={cn(
                            'inline-flex items-center gap-2 rounded-[3px] px-3 py-1.5 text-[0.82rem] font-semibold ring-1 ring-inset',
                            filter === f.key ? 'dgf-selected ring-transparent' : 'bg-white text-[#5F6B7C] ring-[#DFE2E7] hover:text-[#1F6E4A] dark:bg-white/5 dark:text-white/80 dark:ring-white/10',
                        )}
                    >
                        {f.label}
                        <b className={cn('rounded-[3px] px-1.5 text-[0.72rem]', filter === f.key ? 'bg-white/25' : 'bg-[#F1F2F4] text-[#273142] dark:bg-white/10 dark:text-white')}>{count(f.key)}</b>
                    </button>
                ))}
            </div>
            <div className="-mx-6 mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                    <thead className="text-dgf-muted text-left text-xs">
                        <tr className="border-y border-[#EFEEEA] dark:border-white/10">
                            <th className="px-6 py-2.5 font-semibold">Projet</th>
                            <th className="px-3 py-2.5 font-semibold">Bailleurs</th>
                            <th className="px-3 py-2.5 font-semibold">État</th>
                            <th className="px-3 py-2.5 font-semibold">Prochaine échéance</th>
                            <th className="px-6 py-2.5 font-semibold">Décaissé depuis l’origine</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEEEA] dark:divide-white/10">
                        {shown.map((r) => (
                            <tr key={r.id} className="align-top hover:bg-[#F7F8F7] dark:hover:bg-white/[0.03]">
                                <td className="px-6 py-3">
                                    <Link href={`/projets/${r.id}`} className="text-dgf-ink font-bold hover:text-[#9C5118]">
                                        {r.title}
                                    </Link>
                                    <span className="text-dgf-muted block text-xs">
                                        <span className="font-mono">{r.code}</span> · {statusLabel(r.status)}
                                        {r.sector && ` · ${r.sector}`}
                                    </span>
                                </td>
                                <td className="px-3 py-3 text-xs">{r.donors.length ? r.donors.join(', ') : '—'}</td>
                                <td className="px-3 py-3">
                                    <span className={cn('inline-block rounded-[3px] px-2 py-0.5 text-xs font-bold', STATE[r.state].cls)}>{STATE[r.state].label}</span>
                                    {r.reasons[0] && <span className="text-dgf-muted mt-1 block max-w-[16rem] text-xs">{r.reasons[0]}</span>}
                                </td>
                                <td className="px-3 py-3 text-xs">
                                    {r.next ? (
                                        <>
                                            <b className="dgf-num text-dgf-ink block">{date(r.next.date)}</b>
                                            <span className="text-dgf-muted">{r.next.label}</span>
                                        </>
                                    ) : (
                                        <span className="text-dgf-muted">—</span>
                                    )}
                                </td>
                                <td className="px-6 py-3">
                                    <span className="flex items-center gap-2">
                                        <span className="h-2 w-20 overflow-hidden rounded-full bg-[#E6E9E7] dark:bg-white/10" aria-hidden>
                                            <span className="block h-full rounded-full bg-[#27865B]" style={{ width: `${Math.min(Number(r.rate ?? 0), 100)}%` }} />
                                        </span>
                                        <b className="dgf-num">{pct(r.rate, 0)}</b>
                                    </span>
                                    <span className="text-dgf-muted text-xs">
                                        {moneyShort(r.disbursed)} sur {moneyShort(r.envelope)} FCFA
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="text-dgf-muted mt-4 text-xs">
                État calculé à partir des alertes ouvertes du projet : une alerte critique signale un retard critique, une alerte haute un retard, une alerte moyenne ou une échéance proche un projet à surveiller.
            </p>
        </section>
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
                    className="text-sm file:mr-3 file:rounded-[5px] file:border-0 file:bg-[#FFF1E5] file:px-3 file:py-2 file:font-semibold file:text-[#9C5118]"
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
