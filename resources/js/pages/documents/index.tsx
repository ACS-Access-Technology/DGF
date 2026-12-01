import { confirmDialog } from '@/components/dgf/ask';
import { Btn, Field, SelectInput, StatTile, TextInput } from '@/components/dgf/form';
import { Empty, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router, useForm } from '@inertiajs/react';
import {
    Archive,
    BadgeCheck,
    CloudUpload,
    FileText,
    Folder,
    FolderOpen,
    FolderTree,
    LayoutGrid,
    Link2,
    List,
    Lock,
    Pencil,
    Search,
    Trash2,
    X,
} from 'lucide-react';
import { type DragEvent, useState } from 'react';

type Version = { id: number; version_label: string; original_name: string; mime: string | null; size: number; hash: string; created_at: string };
type Doc = {
    id: number;
    title: string;
    category: string;
    folder: string;
    confidentiality: string;
    keywords: string | null;
    archive_state: string;
    validated_at: string | null;
    share_until: string | null;
    created_at: string;
    project: { id: number; code: string; title: string } | null;
    versions: Version[];
};
type Props = {
    documents: { data: Doc[]; links: { url: string | null; label: string; active: boolean }[]; total: number };
    filters: { q?: string; category?: string; project_id?: string };
    categories: string[];
    projects: { id: number; code: string; title: string }[];
    canCreate: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    stats: {
        total: number;
        validated: number;
        archived: number;
        shared: number;
        byCategory: Record<string, number>;
        byProject: Record<string, number>;
    };
};

const CAT_LABEL = (c: string) => c.replace(/_/g, ' ');
// File-type tiles: colour by family (never colour alone: the extension is printed on the tile).
const TYPE = (name = '') => {
    const ext = name.split('.').pop()?.toLowerCase() ?? '';
    if (ext === 'pdf') return { ext: 'PDF', cls: 'from-[#E98735] to-[#D9772A]' };
    if (['xls', 'xlsx', 'csv'].includes(ext)) return { ext: ext.toUpperCase(), cls: 'from-[#27865B] to-[#27865B]' };
    if (['doc', 'docx', 'md', 'txt'].includes(ext)) return { ext: ext.toUpperCase(), cls: 'from-[#5A6474] to-[#273142]' };
    if (['ppt', 'pptx'].includes(ext)) return { ext: 'PPTX', cls: 'from-[#F2B33D] to-[#C27C0E]' };
    if (['png', 'jpg', 'jpeg'].includes(ext)) return { ext: ext.toUpperCase(), cls: 'from-[#2BB3A0] to-[#0E7A6C]' };
    return { ext: ext.toUpperCase() || 'FICHIER', cls: 'from-[#B9A890] to-[#7D6B55]' };
};
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);

export default function Documents({ documents, filters, categories, projects, canCreate, canUpdate, canDelete, stats }: Props) {
    const [view, setView] = useState<'grid' | 'list'>('grid');
    const [q, setQ] = useState(filters.q ?? '');
    const [upload, setUpload] = useState(false);
    const go = (next: Partial<Props['filters']>) => router.get('/documents', { ...filters, ...next }, { preserveState: true, preserveScroll: true });
    const active = (k: keyof Props['filters'], v: string) => String(filters[k] ?? '') === v;

    return (
        <AppLayout breadcrumbs={[{ title: 'Documents', href: '/documents' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={FolderOpen}
                    title="Documentation des projets et de la DSEPPP"
                    meta="Plan de classement normé, versions V1 → VF, partage temporisé."
                    actions={
                        canCreate && (
                            <Btn variant="green" icon={CloudUpload} onClick={() => setUpload((v) => !v)}>
                                Déposer des documents
                            </Btn>
                        )
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile icon={FileText} label="Documents" value={stats.total} note="dans votre périmètre" />
                    <StatTile
                        icon={BadgeCheck}
                        label="Versions finales"
                        value={stats.validated}
                        note="VF : suppression définitive interdite"
                        tone="green"
                    />
                    <StatTile icon={Archive} label="Archivés" value={stats.archived} note="intermédiaire ou définitif" tone="ink" />
                    <StatTile icon={Link2} label="Partages actifs" value={stats.shared} note="liens internes à durée limitée" />
                </div>

                {upload && canCreate && <UploadPanel categories={categories} projects={projects} onClose={() => setUpload(false)} />}

                <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
                    {/* Classification plan (annexe B) */}
                    <aside className="dgf-panel h-fit p-4 lg:sticky lg:top-20">
                        <p className="dgf-eyebrow text-dgf-ink mb-3">Plan de classement</p>
                        <button
                            type="button"
                            onClick={() => go({ category: undefined, project_id: undefined })}
                            className={cn(
                                'mb-1 flex w-full items-center gap-2 px-2.5 py-2 text-left text-sm font-semibold',
                                !filters.category && !filters.project_id ? 'bg-dgf-orange-soft text-[#9C5118]' : 'hover:bg-dgf-orange-wash',
                            )}
                        >
                            <FolderTree className="size-4" /> Tous les documents
                            <span className="ml-auto text-xs">{stats.total}</span>
                        </button>
                        <ul className="mb-4 grid gap-0.5">
                            {categories.map((c) => (
                                <li key={c}>
                                    <button
                                        type="button"
                                        onClick={() => go({ category: c, project_id: undefined })}
                                        className={cn(
                                            'flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[0.84rem]',
                                            active('category', c)
                                                ? 'bg-dgf-orange-soft font-semibold text-[#9C5118]'
                                                : 'text-dgf-ink hover:bg-dgf-orange-wash',
                                        )}
                                    >
                                        <Folder
                                            className={cn(
                                                'size-4 shrink-0',
                                                stats.byCategory[c] ? 'fill-[#FBE2C9] text-[#9C5118]' : 'text-[#D6D3CC]',
                                            )}
                                        />
                                        <span className="truncate">{CAT_LABEL(c)}</span>
                                        <span className="text-dgf-muted ml-auto text-xs">{stats.byCategory[c] ?? 0}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <p className="dgf-eyebrow text-dgf-ink mb-2">Dossiers projets</p>
                        <ul className="grid max-h-72 gap-0.5 overflow-y-auto pr-1">
                            {projects.map((p) => (
                                <li key={p.id}>
                                    <button
                                        type="button"
                                        onClick={() => go({ project_id: String(p.id), category: undefined })}
                                        title={p.title}
                                        className={cn(
                                            'flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[0.8rem]',
                                            active('project_id', String(p.id))
                                                ? 'bg-dgf-green-soft text-dgf-green-ink font-semibold'
                                                : 'text-dgf-ink hover:bg-dgf-orange-wash',
                                        )}
                                    >
                                        <Folder className="size-4 shrink-0 fill-[#D9EDE2] text-[#1F6E4A]" />
                                        <span className="truncate font-mono text-[0.72rem]">{p.code}</span>
                                        <span className="text-dgf-muted ml-auto text-xs">{stats.byProject[p.id] ?? 0}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </aside>

                    <section className="flex min-w-0 flex-col gap-4">
                        <div className="dgf-panel flex flex-wrap items-center gap-3 p-3">
                            <form
                                className="relative min-w-60 flex-1"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    go({ q: q || undefined });
                                }}
                            >
                                <Search className="text-dgf-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                                <TextInput
                                    aria-label="Rechercher un document"
                                    placeholder="Titre, mot-clé, catégorie…"
                                    value={q}
                                    onChange={(e) => setQ(e.target.value)}
                                    className="pl-9"
                                />
                            </form>
                            <div className="flex rounded-[5px] bg-[#F1EFEA] p-1" role="group" aria-label="Affichage">
                                {(
                                    [
                                        ['grid', LayoutGrid, 'Vignettes'],
                                        ['list', List, 'Liste'],
                                    ] as const
                                ).map(([key, Icon, label]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        aria-pressed={view === key}
                                        aria-label={label}
                                        onClick={() => setView(key)}
                                        className={cn('p-2', view === key ? 'bg-white text-[#9C5118] shadow-sm' : 'text-dgf-muted')}
                                    >
                                        <Icon className="size-4" />
                                    </button>
                                ))}
                            </div>
                            <span className="text-dgf-muted text-xs">{documents.total} document(s)</span>
                        </div>

                        {documents.data.length === 0 ? (
                            <Empty>Aucun document dans ce dossier.</Empty>
                        ) : view === 'grid' ? (
                            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                {documents.data.map((d) => (
                                    <DocCard key={d.id} d={d} canUpdate={canUpdate} canDelete={canDelete} />
                                ))}
                            </ul>
                        ) : (
                            <ul className="dgf-panel divide-y divide-[#F1EFEA]">
                                {documents.data.map((d) => (
                                    <DocRow key={d.id} d={d} canUpdate={canUpdate} canDelete={canDelete} />
                                ))}
                            </ul>
                        )}

                        {documents.links.length > 3 && (
                            <nav className="flex flex-wrap gap-1" aria-label="Pagination">
                                {documents.links.map((l, i) =>
                                    l.url ? (
                                        <Link
                                            key={i}
                                            href={l.url}
                                            preserveScroll
                                            className={cn(
                                                'dgf-btn px-3 py-1.5 text-sm',
                                                l.active ? 'bg-[#E98735] text-[#273142]' : 'text-dgf-ink bg-white ring-1 ring-[#E8E7E3]',
                                            )}
                                            dangerouslySetInnerHTML={{ __html: l.label }}
                                        />
                                    ) : null,
                                )}
                            </nav>
                        )}
                    </section>
                </div>
            </div>
        </AppLayout>
    );
}

function Badges({ d }: { d: Doc }) {
    const last = d.versions.at(-1);
    return (
        <div className="flex flex-wrap gap-1">
            {last && (
                <span
                    className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.68rem] font-bold',
                        last.version_label === 'VF' ? 'bg-dgf-green-soft text-dgf-green-ink' : 'bg-dgf-orange-soft text-[#9C5118]',
                    )}
                >
                    {last.version_label === 'VF' && <BadgeCheck className="size-3" />}
                    {last.version_label}
                    {d.versions.length > 1 && ` · ${d.versions.length} versions`}
                </span>
            )}
            {d.confidentiality !== 'interne' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#273142] px-2 py-0.5 text-[0.68rem] font-semibold text-white">
                    <Lock className="size-3" /> {d.confidentiality}
                </span>
            )}
            {d.archive_state !== 'courant' && (
                <span className="text-dgf-muted rounded-full bg-[#F1EFEA] px-2 py-0.5 text-[0.68rem] font-semibold">archive {d.archive_state}</span>
            )}
        </div>
    );
}

/** Edit and delete next to each document; deletion is logical and confirmed. */
function DocActions({ d, canUpdate, canDelete, className }: { d: Doc; canUpdate: boolean; canDelete: boolean; className?: string }) {
    if (!canUpdate && !canDelete) return null;
    return (
        <span className={cn('flex gap-1', className)}>
            {canUpdate && (
                <Link
                    href={`/documents/${d.id}?modifier=1`}
                    aria-label={`Modifier ${d.title}`}
                    title="Modifier"
                    className="text-dgf-muted rounded-lg bg-white/90 p-1.5 shadow-sm hover:text-[#9C5118] dark:bg-white/10"
                >
                    <Pencil className="size-4" />
                </Link>
            )}
            {canDelete && (
                <button
                    type="button"
                    aria-label={`Supprimer ${d.title}`}
                    title="Supprimer"
                    onClick={async () =>
                        (await confirmDialog({
                            title: `Supprimer « ${d.title} » ?`,
                            message: 'Le document quitte la GED ; un administrateur ou l’archiviste peut le restaurer.',
                            confirmLabel: 'Supprimer',
                            tone: 'danger',
                        })) && router.delete(`/documents/${d.id}`, { preserveScroll: true })
                    }
                    className="text-dgf-muted hover:text-dgf-danger rounded-lg bg-white/90 p-1.5 shadow-sm dark:bg-white/10"
                >
                    <Trash2 className="size-4" />
                </button>
            )}
        </span>
    );
}

function DocCard({ d, canUpdate, canDelete }: { d: Doc; canUpdate: boolean; canDelete: boolean }) {
    const last = d.versions.at(-1);
    const t = TYPE(last?.original_name);
    return (
        <li className="relative">
            <DocActions d={d} canUpdate={canUpdate} canDelete={canDelete} className="absolute top-2 left-2 z-10" />
            <Link
                href={`/documents/${d.id}`}
                className="group dgf-panel flex h-full flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-20px_rgba(120,60,0,0.55)]"
            >
                <div className="relative flex h-28 items-end justify-between bg-gradient-to-br from-[#FFF6EE] to-[#FFEBDA] p-4">
                    <span aria-hidden className="absolute top-0 right-6 h-10 w-16 rounded-b-xl bg-white/60" />
                    <span
                        className={cn(
                            'relative flex h-16 w-13 flex-col items-center justify-end rounded-lg bg-gradient-to-br pb-2 text-[0.62rem] font-black tracking-wide text-white shadow-[0_10px_18px_-10px_rgba(60,30,0,0.9)]',
                            t.cls,
                        )}
                        style={{ clipPath: 'polygon(0 0, 72% 0, 100% 22%, 100% 100%, 0 100%)' }}
                    >
                        {t.ext}
                    </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                    <p className="text-dgf-ink line-clamp-2 font-semibold group-hover:text-[#9C5118]">{d.title}</p>
                    <p className="text-dgf-muted truncate font-mono text-[0.68rem]" title={d.folder}>
                        {d.folder}
                    </p>
                    <Badges d={d} />
                    <div className="text-dgf-muted mt-auto flex items-center justify-between border-t border-[#F1EFEA] pt-2 text-xs">
                        <span className="truncate">{d.project?.code ?? 'Institutionnel'}</span>
                        <span>
                            {last ? kb(last.size) : ''} · {date(d.created_at)}
                        </span>
                    </div>
                </div>
            </Link>
        </li>
    );
}

function DocRow({ d, canUpdate, canDelete }: { d: Doc; canUpdate: boolean; canDelete: boolean }) {
    const last = d.versions.at(-1);
    const t = TYPE(last?.original_name);
    return (
        <li className="hover:bg-dgf-orange-wash/60 flex items-center pr-3">
            <Link href={`/documents/${d.id}`} className="flex min-w-0 flex-1 items-center gap-4 px-4 py-3">
                <span
                    className={cn(
                        'flex size-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-[0.58rem] font-black text-white',
                        t.cls,
                    )}
                >
                    {t.ext}
                </span>
                <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{d.title}</p>
                    <p className="text-dgf-muted truncate font-mono text-[0.68rem]">{d.folder}</p>
                </div>
                <Badges d={d} />
                <span className="text-dgf-muted hidden w-24 text-right text-xs md:block">{date(d.created_at)}</span>
            </Link>
            <DocActions d={d} canUpdate={canUpdate} canDelete={canDelete} />
        </li>
    );
}

function UploadPanel({ categories, projects, onClose }: { categories: string[]; projects: Props['projects']; onClose: () => void }) {
    const form = useForm({
        project_id: projects[0] ? String(projects[0].id) : '',
        category: categories[0] ?? '',
        title: '',
        confidentiality: 'interne',
        keywords: '',
        retention_years: '10',
        version_label: 'V1',
        files: [] as File[],
    });
    const [over, setOver] = useState(false);
    const add = (list: FileList | null) => list && form.setData('files', [...form.data.files, ...Array.from(list)]);
    const drop = (e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        add(e.dataTransfer.files);
    };
    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/documents', { forceFormData: true, preserveScroll: true, onSuccess: onClose });
            }}
            className="dgf-panel grid gap-5 p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
        >
            <label
                onDragOver={(e) => {
                    e.preventDefault();
                    setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={drop}
                className={cn(
                    'flex min-h-56 cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed p-6 text-center transition-colors',
                    over
                        ? 'bg-dgf-green-soft border-[#27865B]'
                        : 'hover:border-dgf-orange border-[#F2D3B4] bg-gradient-to-br from-[#FFFAF5] to-[#FFF1E5]',
                )}
            >
                <span className="flex size-16 items-center justify-center rounded-2xl bg-[#E98735] text-[#273142] shadow-[0_12px_24px_-12px_rgba(151,74,20,0.9)]">
                    <CloudUpload className="size-8" />
                </span>
                <span className="text-dgf-ink font-semibold">Glissez-déposez vos fichiers ici, ou cliquez pour parcourir</span>
                <span className="text-dgf-muted text-xs">PDF, DOCX, XLSX, PPTX, TXT, MD, PNG, JPG · 100 Mo maximum par fichier</span>
                <input
                    type="file"
                    multiple
                    className="sr-only"
                    onChange={(e) => add(e.target.files)}
                    accept=".pdf,.docx,.xlsx,.pptx,.txt,.md,.png,.jpg,.jpeg"
                />
                {form.data.files.length > 0 && (
                    <ul className="mt-2 flex flex-wrap justify-center gap-1.5">
                        {form.data.files.map((f, i) => (
                            <li key={i} className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-medium shadow-sm">
                                {f.name} · {kb(f.size)}
                                <button
                                    type="button"
                                    aria-label={`Retirer ${f.name}`}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        form.setData(
                                            'files',
                                            form.data.files.filter((_, j) => j !== i),
                                        );
                                    }}
                                    className="text-dgf-muted hover:text-dgf-danger"
                                >
                                    <X className="size-3" />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                {form.errors.files && <span className="text-dgf-danger text-xs font-medium">{form.errors.files}</span>}
            </label>
            <div className="grid content-start gap-3">
                <div className="flex items-start justify-between">
                    <p className="font-serif text-lg font-bold">Métadonnées</p>
                    <button type="button" onClick={onClose} aria-label="Fermer" className="text-dgf-muted hover:bg-dgf-orange-wash p-1.5">
                        <X className="size-4" />
                    </button>
                </div>
                <Field label="Titre" error={form.errors.title}>
                    {(id) => <TextInput id={id} value={form.data.title} onChange={(e) => form.setData('title', e.target.value)} />}
                </Field>
                <div className="grid grid-cols-2 gap-3">
                    <Field label="Projet" error={form.errors.project_id}>
                        {(id) => (
                            <SelectInput id={id} value={form.data.project_id} onChange={(e) => form.setData('project_id', e.target.value)}>
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.code}
                                    </option>
                                ))}
                            </SelectInput>
                        )}
                    </Field>
                    <Field label="Catégorie">
                        {(id) => (
                            <SelectInput id={id} value={form.data.category} onChange={(e) => form.setData('category', e.target.value)}>
                                {categories.map((c) => (
                                    <option key={c} value={c}>
                                        {CAT_LABEL(c)}
                                    </option>
                                ))}
                            </SelectInput>
                        )}
                    </Field>
                    <Field label="Confidentialité">
                        {(id) => (
                            <SelectInput id={id} value={form.data.confidentiality} onChange={(e) => form.setData('confidentiality', e.target.value)}>
                                <option value="interne">Interne</option>
                                <option value="restreint">Restreint</option>
                                <option value="confidentiel">Confidentiel</option>
                            </SelectInput>
                        )}
                    </Field>
                    <Field label="Version">
                        {(id) => (
                            <SelectInput id={id} value={form.data.version_label} onChange={(e) => form.setData('version_label', e.target.value)}>
                                <option value="V1">V1 (travail)</option>
                                <option value="VF">VF (finale, scellée)</option>
                            </SelectInput>
                        )}
                    </Field>
                </div>
                <Field label="Mots-clés">
                    {(id) => (
                        <TextInput
                            id={id}
                            value={form.data.keywords}
                            onChange={(e) => form.setData('keywords', e.target.value)}
                            placeholder="convention, avenant, PTBA…"
                        />
                    )}
                </Field>
                <Btn type="submit" busy={form.processing} icon={CloudUpload} disabled={!form.data.files.length}>
                    Déposer {form.data.files.length > 0 ? `${form.data.files.length} fichier(s)` : ''}
                </Btn>
            </div>
        </form>
    );
}
