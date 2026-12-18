import { ModulePage } from '@/components/dgf/module-page';
import { Empty } from '@/components/dgf/registre';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

type Detail = { id: string; label: string; start: string; end: string; progress: number | null; late: boolean; href: string };
type Phase = Detail & { details: Detail[] };
type Row = {
    id: number;
    code: string;
    title: string;
    status: string;
    sector: string | null;
    ministry: string | null;
    ugp: string | null;
    donors: string[];
    zones: number[];
    start: string | null;
    end: string | null;
    late: boolean;
    phases: Phase[];
};
type Props = { projects: Row[]; statuses: Record<string, string>; zones: { id: number; label: string }[] };

const EMPTY = { project: '', donor: '', sector: '', status: '', org: '', zone: '', from: '', to: '' };

export default function Timeline({ projects, statuses, zones }: Props) {
    const [scale, setScale] = useState<'mois' | 'trimestre' | 'annee'>('annee');
    const [filters, setFilters] = useState(EMPTY);
    const [open, setOpen] = useState<number | null>(null);
    const [phase, setPhase] = useState<string | null>(null);
    const options = useMemo(() => {
        const donor = [...new Set(projects.flatMap((p) => p.donors))].sort();
        const sector = [...new Set(projects.map((p) => p.sector).filter(Boolean) as string[])].sort();
        const org = [...new Set(projects.flatMap((p) => [p.ministry, p.ugp]).filter(Boolean) as string[])].sort();
        return { donor, sector, org };
    }, [projects]);
    const rows = projects.filter((p) => {
        if (filters.project && String(p.id) !== filters.project) return false;
        if (filters.donor && !p.donors.includes(filters.donor)) return false;
        if (filters.sector && p.sector !== filters.sector) return false;
        if (filters.status && p.status !== filters.status) return false;
        if (filters.org && p.ministry !== filters.org && p.ugp !== filters.org) return false;
        if (filters.zone && !p.zones.includes(Number(filters.zone))) return false;
        if (filters.from && p.end && p.end < filters.from) return false;
        if (filters.to && p.start && p.start > filters.to) return false;
        return true;
    });
    const today = iso(new Date());
    const bounds = [today, ...rows.flatMap((p) => [p.start, p.end, ...p.phases.flatMap((ph) => [ph.start, ph.end, ...ph.details.flatMap((d) => [d.start, d.end])])].filter(Boolean) as string[])];
    const origin = bounds.reduce((min, d) => (d < min ? d : min), bounds[0] ?? '2025-01-01');
    const finish = bounds.reduce((max, d) => (d > max ? d : max), bounds[0] ?? '2026-12-31');
    const ticks = columns(origin, finish, scale);
    const span = Math.max(day(ticks[ticks.length - 1].end) - day(ticks[0].start), 1);
    const active = Object.values(filters).filter(Boolean).length;
    const toggle = (id: number) => {
        setOpen(open === id ? null : id);
        setPhase(null);
    };

    return (
        <ModulePage module="projets" title="Timeline" tab="Timeline" meta="Une ligne par projet, dépliez-la pour voir ses étapes. Trait orange : aujourd’hui ; vert clair : reste à courir jusqu’à la fin prévue, marquée en orange foncé ; l’année en cours est en vert.">
            <section className="dgf-panel p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 className="text-dgf-ink text-sm font-bold">Filtres</h2>
                    {active > 0 && (
                        <button type="button" onClick={() => setFilters(EMPTY)} className="text-dgf-orange-ink text-xs font-bold">
                            Effacer ({active})
                        </button>
                    )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <Select label="Projet" value={filters.project} onChange={(v) => setFilters({ ...filters, project: v })}>
                        <option value="">Tous les projets</option>
                        {projects.map((p) => (
                            <option key={p.id} value={p.id}>{p.code}</option>
                        ))}
                    </Select>
                    <Select label="Bailleur" value={filters.donor} onChange={(v) => setFilters({ ...filters, donor: v })}>
                        <option value="">Tous les bailleurs</option>
                        {options.donor.map((d) => <option key={d}>{d}</option>)}
                    </Select>
                    <Select label="Secteur" value={filters.sector} onChange={(v) => setFilters({ ...filters, sector: v })}>
                        <option value="">Tous les secteurs</option>
                        {options.sector.map((d) => <option key={d}>{d}</option>)}
                    </Select>
                    <Select label="Statut" value={filters.status} onChange={(v) => setFilters({ ...filters, status: v })}>
                        <option value="">Tous les statuts</option>
                        {Object.entries(statuses).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                    </Select>
                    <Select label="Organisation" value={filters.org} onChange={(v) => setFilters({ ...filters, org: v })}>
                        <option value="">Toutes les organisations</option>
                        {options.org.map((d) => <option key={d}>{d}</option>)}
                    </Select>
                    <Select label="Zone" value={filters.zone} onChange={(v) => setFilters({ ...filters, zone: v })}>
                        <option value="">Toutes les zones</option>
                        {zones.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
                    </Select>
                    <label className="text-dgf-ink text-xs font-bold">
                        Du
                        <input type="month" value={filters.from.slice(0, 7)} onChange={(e) => setFilters({ ...filters, from: e.target.value ? `${e.target.value}-01` : '' })} className="text-dgf-ink mt-1.5 h-10 w-full rounded-[5px] border border-[#DFE2E7] bg-white px-2 text-sm font-medium dark:bg-white/5" />
                    </label>
                    <label className="text-dgf-ink text-xs font-bold">
                        Au
                        <input type="month" value={filters.to.slice(0, 7)} onChange={(e) => setFilters({ ...filters, to: e.target.value ? `${e.target.value}-28` : '' })} className="text-dgf-ink mt-1.5 h-10 w-full rounded-[5px] border border-[#DFE2E7] bg-white px-2 text-sm font-medium dark:bg-white/5" />
                    </label>
                </div>
            </section>

            <div className="flex flex-wrap items-center gap-2">
                {(['annee', 'trimestre', 'mois'] as const).map((s) => (
                    <button key={s} type="button" aria-pressed={scale === s} onClick={() => setScale(s)} className={cn('dgf-btn h-9 px-3 text-xs font-bold', scale === s ? 'bg-[#E98735] text-[#273142]' : 'bg-white text-dgf-ink ring-1 ring-[#DFE2E7] dark:bg-white/5')}>
                        {s === 'mois' ? 'Mois' : s === 'trimestre' ? 'Trimestre' : 'Année'}
                    </button>
                ))}
                <span className="text-dgf-muted text-xs">{rows.length} projet(s)</span>
            </div>

            {rows.length === 0 ? (
                <Empty>Aucun projet pour ces filtres.</Empty>
            ) : (
                <div className="dgf-panel overflow-x-auto p-3">
                    <div className="min-w-[640px]">
                        <div className="text-dgf-muted mb-2 grid text-[0.68rem] font-semibold" style={{ gridTemplateColumns: `16rem repeat(${ticks.length}, minmax(2.5rem, 1fr))` }}>
                            <span>Projet</span>
                            {ticks.map((t) => (
                                <span key={t.label} className={cn('px-1', t.start <= today && today <= t.end && 'rounded-[3px] bg-[#EAF5EE] font-bold text-[#1F6E4A] dark:bg-[#27865B]/20 dark:text-[#6FDC9F]')}>
                                    {t.label}
                                </span>
                            ))}
                        </div>
                        <ul className="grid gap-1">
                            {rows.map((project) => (
                                <li key={project.id}>
                                    <div className="grid items-center gap-2" style={{ gridTemplateColumns: '16rem minmax(0, 1fr)' }}>
                                        <button type="button" onClick={() => toggle(project.id)} className="flex min-w-0 items-center gap-1 text-left text-sm font-semibold" aria-expanded={open === project.id}>
                                            <ChevronRight className={cn('size-4 shrink-0 transition-transform', open === project.id && 'rotate-90')} />
                                            <span className="truncate"><span className="text-dgf-muted font-mono text-xs">{project.code}</span> {project.title}</span>
                                        </button>
                                        <Bar item={{ start: project.start ?? origin, end: project.end ?? finish, late: project.late, progress: null, href: `/projets/${project.id}` }} origin={ticks[0].start} span={span} tone="bg-[#27865B]" planned />
                                    </div>
                                    {open === project.id && (
                                        <ul className="mt-1 grid gap-1 pl-5">
                                            {project.phases.map((item) => (
                                                <li key={item.id}>
                                                    <div className="grid items-center gap-2" style={{ gridTemplateColumns: '16rem minmax(0, 1fr)' }}>
                                                        <button type="button" onClick={() => setPhase(phase === item.id ? null : item.id)} className="text-dgf-ink flex min-w-0 items-center gap-1 text-left text-xs font-semibold" aria-expanded={phase === item.id}>
                                                            <ChevronRight className={cn('size-3.5 shrink-0', phase === item.id && 'rotate-90')} />
                                                            <span className="truncate">{item.label}</span>
                                                        </button>
                                                        <Bar item={item} origin={ticks[0].start} span={span} tone="bg-[#273142]" />
                                                    </div>
                                                    {phase === item.id && (
                                                        <ul className="mt-1 grid gap-1 pl-5">
                                                            {item.details.map((detail) => (
                                                                <li key={detail.id} className="grid items-center gap-2" style={{ gridTemplateColumns: '16rem minmax(0, 1fr)' }}>
                                                                    <Link href={detail.href} className="text-dgf-muted truncate pl-5 text-xs hover:text-dgf-orange-ink">{detail.label}</Link>
                                                                    <Bar item={detail} origin={ticks[0].start} span={span} tone="bg-[#E98735]" />
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}
        </ModulePage>
    );
}

function Bar({ item, origin, span, tone, planned }: { item: { start: string; end: string; late: boolean; progress: number | null; href: string }; origin: string; span: number; tone: string; planned?: boolean }) {
    const left = ((day(item.start) - day(origin)) / span) * 100;
    const width = Math.max(((day(item.end) - day(item.start)) / span) * 100, 1.2);
    const now = ((Date.now() - day(origin)) / span) * 100;
    // project line: what is still to come, up to the planned end, in another colour, the planned end marked in orange
    const ahead = planned && !item.late ? Math.min(Math.max(left + width - Math.max(now, left), 0), width) : 0;
    return (
        <span className="relative h-5 rounded-[5px] bg-[#F4F3EF] dark:bg-white/5">
            {/* today, on every line: what is left of a bar is still to come */}
            <span aria-hidden className="absolute inset-y-0 z-10 w-0.5 bg-[#E98735]" style={{ left: `${Math.min(Math.max(now, 0), 100)}%` }} />
            {ahead > 0 && (
                <>
                    <span aria-hidden className="absolute inset-y-1 z-[1] rounded-r-[4px] bg-[#9CCFB4] dark:bg-[#27865B]/50" style={{ left: `${Math.max(left + width - ahead, 0)}%`, width: `${ahead}%` }} />
                    <span className="absolute -inset-y-0.5 z-[2] w-1.5 rounded-[2px] bg-[#C2560F]" style={{ left: `calc(${Math.min(left + width, 100)}% - 6px)` }} title={`Fin prévue le ${date(item.end)}`} />
                </>
            )}
            <Link href={item.href} className={cn('absolute inset-y-1 rounded-[4px]', item.late ? 'bg-[#B42318]' : tone)} style={{ left: `${Math.max(left, 0)}%`, width: `${Math.min(width, 100 - Math.max(left, 0))}%` }} title={`Du ${date(item.start)} au ${date(item.end)}`} />
        </span>
    );
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
    return (
        <label className="text-dgf-ink text-xs font-bold">
            {label}
            <select value={value} onChange={(e) => onChange(e.target.value)} className="text-dgf-ink mt-1.5 h-10 w-full rounded-[5px] border border-[#DFE2E7] bg-white px-2 text-sm font-medium dark:bg-white/5">
                {children}
            </select>
        </label>
    );
}

function day(iso: string): number {
    return Date.parse(iso.slice(0, 10));
}

function columns(start: string, end: string, scale: 'mois' | 'trimestre' | 'annee'): { label: string; start: string; end: string }[] {
    const from = new Date(start.slice(0, 10));
    const to = new Date(end.slice(0, 10));
    const out: { label: string; start: string; end: string }[] = [];
    if (scale === 'annee') {
        for (let y = from.getFullYear(); y <= to.getFullYear(); y++) out.push({ label: String(y), start: `${y}-01-01`, end: `${y}-12-31` });
    } else if (scale === 'trimestre') {
        const cursor = new Date(from.getFullYear(), Math.floor(from.getMonth() / 3) * 3, 1);
        while (cursor <= to) {
            const y = cursor.getFullYear();
            const q = Math.floor(cursor.getMonth() / 3) + 1;
            const last = new Date(y, q * 3, 0);
            out.push({ label: `T${q} ${y}`, start: iso(cursor), end: iso(last) });
            cursor.setMonth(cursor.getMonth() + 3);
        }
    } else {
        const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
        while (cursor <= to) {
            const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
            out.push({ label: cursor.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }), start: iso(cursor), end: iso(last) });
            cursor.setMonth(cursor.getMonth() + 1);
        }
    }
    return out.length ? out : [{ label: '—', start, end }];
}

function iso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
