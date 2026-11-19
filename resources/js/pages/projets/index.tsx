import { Btn, btnLink, SelectInput, TextInput } from '@/components/dgf/form';
import { CountUp } from '@/components/dgf/count-up';
import { DemoNotice, Empty, ExecutionBar, PageHead, StatusPill } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, dueIn, LIFECYCLE, money, moneyShort, pct, statusLabel } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router } from '@inertiajs/react';
import { AlertTriangle, ArrowDownUp, Briefcase, CalendarClock, Download, LayoutGrid, List, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';

type Row = {
    id: number; code: string; title: string; status: string; sector: string | null; ministry: string | null; programme: string | null; responsible: string | null;
    envelope: string; disbursed: string; committed: string; remaining: string; rate: string | null; physical: number | null; deadline: string | null;
    suspensionRisk: boolean; risks: number; highRisks: number; donors: { id: number; label: string | null; envelope: string; disbursed: string }[];
};
type Group = { label: string; count?: number; envelope: number; disbursed: number };
type Props = {
    rows: Row[];
    pagination: { page: number; pages: number; total: number };
    summary: {
        projects: number; preparation: number; execution: number; risk: number; envelope: string; disbursed: string; remaining: string; committed: string;
        financial: string | null; physical: number | null; byStatus: Record<string, number>; bySector: Group[]; byDonor: Group[]; counterpart: number; attention: Row[]; deadlines: Row[];
    };
    filters: Record<string, string | undefined>;
    options: {
        statuses: Record<string, string>; sectors: { id: number; label: string }[]; ministries: { id: number; label: string }[]; donors: { id: number; label: string }[];
        zones: { id: number; label: string }[]; programmes: { id: number; name: string }[]; managers: { id: number; name: string }[];
    };
    canCreate: boolean;
};

const clean = (s: string | null | undefined) => (s ?? '—').replace(/\s*[—(]\s*(démonstration|fictif)\)?\s*$/u, '').replace(/ — fictif$/u, '');
const ORDER = LIFECYCLE.map((s) => s.key as string);

export default function Projects({ rows, pagination, summary: s, filters, options, canCreate }: Props) {
    const view = filters.view === 'table' ? 'table' : 'cards';
    const [q, setQ] = useState(filters.q ?? '');
    const [open, setOpen] = useState(false);
    const go = (next: Record<string, string | undefined>) => router.get('/projets', { ...filters, page: undefined, ...next }, { preserveState: true, preserveScroll: true });
    const active = Object.entries(filters).filter(([k, v]) => v && !['view', 'sort', 'dir', 'q'].includes(k)).length;
    const exportUrl = `/projets?${new URLSearchParams({ ...(Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) as Record<string, string>), export: 'csv' })}`;

    return (
        <AppLayout breadcrumbs={[{ title: 'Projets', href: '/projets' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={Briefcase}
                    eyebrow="Module 04 · Projets et programmes"
                    title="Portefeuille des projets"
                    meta={`${s.projects} projet(s) dans votre périmètre${active ? ` · ${active} filtre(s) actif(s)` : ''} · contre-valeur FCFA`}
                    actions={
                        <>
                            <a href={exportUrl} className={btnLink('secondary')}>
                                <Download className="size-4" /> Exporter
                            </a>
                            {canCreate && (
                                <Link href="/projets/creer" className={btnLink('green')}>
                                    <Plus className="size-4" /> Nouveau projet
                                </Link>
                            )}
                        </>
                    }
                />
                <DemoNotice />

                {/* Financing ribbon: one coloured band, not four cards */}
                <section className="grid gap-4 overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFF1E5] via-[#FFF6EE] to-[#EAF5EE] p-5 ring-1 ring-[#F2D3B4] lg:grid-cols-[auto_minmax(0,1fr)]">
                    <div className="flex items-center gap-5">
                        <Ring value={s.financial === null ? null : Number(s.financial)} color="#E98735" label="Exécution financière" />
                        <Ring value={s.physical} color="#27865B" label="Exécution physique" sub="moyenne indicative" />
                    </div>
                    <div className="grid min-w-0 gap-3">
                        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                            <Figure label="Financements" value={moneyShort(s.envelope)} unit="FCFA" />
                            <Figure label="Engagé" value={moneyShort(s.committed)} unit="FCFA" />
                            <Figure label="Décaissé" value={moneyShort(s.disbursed)} unit="FCFA" tone="green" />
                            <Figure label="Reste à décaisser" value={moneyShort(s.remaining)} unit="FCFA" />
                        </div>
                        <ExecutionBar ceiling={Number(s.envelope)} disbursed={Number(s.disbursed)} committed={Number(s.committed)} />
                        <div className="flex flex-wrap gap-2 text-xs">
                            <Chip onClick={() => go({ status: undefined })}>{s.projects} projets</Chip>
                            <Chip onClick={() => go({ status: 'en_maturation' })}>{s.preparation} en préparation</Chip>
                            <Chip onClick={() => go({ status: 'en_execution' })}>{s.execution} en vigueur ou en exécution</Chip>
                            <Chip tone="alert" onClick={() => go({ status: 'suspendu' })}>
                                {s.risk} suspendus ou à risque
                            </Chip>
                            {s.counterpart > 0 && <Chip tone="green">Contrepartie de l’État : {moneyShort(s.counterpart)} FCFA</Chip>}
                        </div>
                    </div>
                </section>

                <div className="grid gap-5 xl:grid-cols-3">
                    <Panel title="Cycle de vie" hint="cliquer un statut filtre le répertoire">
                        <div className="flex h-4 overflow-hidden rounded-full">
                            {ORDER.filter((k) => s.byStatus[k]).map((k, i) => (
                                <button key={k} type="button" title={`${statusLabel(k)} : ${s.byStatus[k]}`} onClick={() => go({ status: k })} style={{ flexGrow: s.byStatus[k], opacity: 0.45 + (i / ORDER.length) * 0.55 }} className={cn('h-full', k === 'suspendu' ? 'bg-dgf-danger' : k === 'proroge' ? 'bg-[#C9A227]' : ['en_cloture', 'cloture'].includes(k) ? 'bg-[#27865B]' : 'bg-[#E98735]')} />
                            ))}
                        </div>
                        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                            {ORDER.map((k) => (
                                <li key={k}>
                                    <button type="button" onClick={() => go({ status: k })} className={cn('flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-white/70', filters.status === k && 'bg-white font-semibold')}>
                                        <span className="truncate">{statusLabel(k)}</span>
                                        <b className="dgf-num">{s.byStatus[k] ?? 0}</b>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </Panel>
                    <Panel title="Par secteur" hint="enveloppe et part décaissée">
                        <Bars groups={s.bySector} onPick={(label) => go({ sector_id: String(options.sectors.find((x) => x.label === label)?.id ?? '') || undefined })} />
                    </Panel>
                    <Panel title="Par bailleur" hint="composition des financements">
                        <Bars groups={s.byDonor} onPick={(label) => go({ donor_id: String(options.donors.find((x) => x.label === label)?.id ?? '') || undefined })} />
                    </Panel>
                </div>

                <div className="grid gap-5 lg:grid-cols-2">
                    <section className="rounded-3xl bg-[#FDF1EE] p-5 ring-1 ring-[#F5C9C2]">
                        <h2 className="flex items-center gap-2 text-sm font-bold text-dgf-danger">
                            <AlertTriangle className="size-4" /> Projets requérant une attention immédiate
                        </h2>
                        {s.attention.length === 0 ? (
                            <p className="mt-3 text-sm text-dgf-muted">Aucun projet signalé.</p>
                        ) : (
                            <ul className="mt-3 grid gap-2">
                                {s.attention.map((r) => (
                                    <li key={r.id}>
                                        <Link href={`/projets/${r.id}`} className="block rounded-2xl bg-white/85 p-3 transition hover:bg-white hover:shadow-sm">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="min-w-0 flex-1 text-sm font-semibold break-words">{clean(r.title)}</span>
                                                <StatusPill status={r.status} />
                                            </div>
                                            <p className="mt-1 text-xs text-dgf-muted">
                                                {r.code} · décaissé {pct(r.rate, 1)} · {r.highRisks} risque(s) élevé(s){r.suspensionRisk && ' · risque de suspension'}
                                            </p>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                    <section className="rounded-3xl bg-[#EEF6F1] p-5 ring-1 ring-[#CFE6D9]">
                        <h2 className="flex items-center gap-2 text-sm font-bold text-[#1F6E4A]">
                            <CalendarClock className="size-4" /> Prochaines dates limites de décaissement
                        </h2>
                        {s.deadlines.length === 0 ? (
                            <p className="mt-3 text-sm text-dgf-muted">Aucune échéance dans les douze mois.</p>
                        ) : (
                            <ol className="mt-3 grid gap-2">
                                {s.deadlines.map((r) => {
                                    const late = r.deadline !== null && new Date(r.deadline) < new Date();
                                    return (
                                        <li key={r.id}>
                                            <Link href={`/projets/${r.id}`} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3 rounded-2xl bg-white/85 p-3 hover:bg-white">
                                                <span className={cn('rounded-xl py-1 text-center text-xs font-bold', late ? 'bg-dgf-danger-soft text-dgf-danger' : 'bg-[#FFF1E5] text-[#9C5118]')}>{dueIn(r.deadline)}</span>
                                                <span className="min-w-0">
                                                    <span className="block text-sm font-semibold break-words">{clean(r.title)}</span>
                                                    <span className="text-xs text-dgf-muted">
                                                        {r.code} · {date(r.deadline)} · reste {moneyShort(r.remaining)} FCFA
                                                    </span>
                                                </span>
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ol>
                        )}
                    </section>
                </div>

                {/* Directory */}
                <section className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="mr-auto font-serif text-xl font-bold">Répertoire</h2>
                        <form
                            className="relative"
                            onSubmit={(e) => {
                                e.preventDefault();
                                go({ q: q || undefined });
                            }}
                        >
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dgf-muted" />
                            <TextInput aria-label="Rechercher un projet" placeholder="Code ou intitulé…" value={q} onChange={(e) => setQ(e.target.value)} className="w-56 pl-9" />
                        </form>
                        <Btn variant="secondary" icon={SlidersHorizontal} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
                            Filtres{active ? ` (${active})` : ''}
                        </Btn>
                        <SelectInput aria-label="Trier par" value={`${filters.sort ?? 'code'}:${filters.dir ?? 'asc'}`} onChange={(e) => { const [sort, dir] = e.target.value.split(':'); go({ sort, dir }); }} className="w-52">
                            <option value="code:asc">Code</option>
                            <option value="envelope:desc">Enveloppe décroissante</option>
                            <option value="rate:asc">Taux décaissé croissant</option>
                            <option value="physical:asc">Exécution physique croissante</option>
                            <option value="deadline:asc">Date limite la plus proche</option>
                            <option value="remaining:desc">Reste à décaisser</option>
                        </SelectInput>
                        <div className="flex rounded-[15px] bg-white p-1 ring-1 ring-[#E8E7E3]" role="group" aria-label="Présentation">
                            {(
                                [
                                    ['cards', LayoutGrid, 'Cartes'],
                                    ['table', List, 'Tableau'],
                                ] as const
                            ).map(([k, Icon, label]) => (
                                <button key={k} type="button" aria-pressed={view === k} aria-label={label} onClick={() => go({ view: k === 'cards' ? undefined : k })} className={cn('p-2', view === k ? 'bg-[#FFF1E5] text-[#9C5118]' : 'text-dgf-muted')}>
                                    <Icon className="size-4" />
                                </button>
                            ))}
                        </div>
                    </div>
                    {open && <FilterPanel filters={filters} options={options} go={go} />}

                    {rows.length === 0 ? (
                        <Empty>Aucun projet ne correspond. Élargissez les filtres.</Empty>
                    ) : view === 'cards' ? (
                        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {rows.map((r) => (
                                <ProjectCard key={r.id} r={r} />
                            ))}
                        </ul>
                    ) : (
                        <ProjectTable rows={rows} go={go} filters={filters} />
                    )}

                    {pagination.pages > 1 && (
                        <nav className="flex flex-wrap items-center justify-center gap-1" aria-label="Pagination">
                            {Array.from({ length: pagination.pages }, (_, i) => i + 1).map((n) => (
                                <button key={n} type="button" onClick={() => router.get('/projets', { ...filters, page: n }, { preserveState: true })} aria-current={n === pagination.page ? 'page' : undefined} className={cn('min-w-9 px-3 py-1.5 text-sm font-semibold', n === pagination.page ? 'bg-[#E98735] text-[#273142]' : 'bg-white text-dgf-ink ring-1 ring-[#E8E7E3]')}>
                                    {n}
                                </button>
                            ))}
                            <span className="ml-2 text-xs text-dgf-muted">{pagination.total} projet(s)</span>
                        </nav>
                    )}
                </section>
            </div>
        </AppLayout>
    );
}

function Ring({ value, color, label, sub }: { value: number | null; color: string; label: string; sub?: string }) {
    const r = 34;
    const c = 2 * Math.PI * r;
    const v = value === null ? 0 : Math.min(value, 100) / 100;
    return (
        <figure className="flex flex-col items-center gap-1.5 text-center">
            <svg viewBox="0 0 84 84" className="size-24" role="img" aria-label={`${label} : ${pct(value, 1)}`}>
                <circle cx="42" cy="42" r={r} fill="none" stroke="#FFFFFF" strokeWidth="9" />
                <circle cx="42" cy="42" r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${v * c} ${c}`} transform="rotate(-90 42 42)" />
                <text x="42" y="47" textAnchor="middle" fontSize="16" fontWeight="700" fill="#273142">
                    {value === null ? '—' : <CountUp svg value={`${Math.round(value)}%`} />}
                </text>
            </svg>
            <figcaption className="text-xs leading-tight font-semibold text-dgf-ink">
                {label}
                {sub && <span className="block font-normal text-dgf-muted">{sub}</span>}
            </figcaption>
        </figure>
    );
}

function Figure({ label, value, unit, tone }: { label: string; value: string; unit: string; tone?: 'green' }) {
    return (
        <div className="min-w-0 rounded-2xl bg-white/80 px-3 py-2.5">
            <p className="text-[0.68rem] font-semibold tracking-wide text-dgf-muted uppercase">{label}</p>
            <p className={cn('dgf-num font-serif text-xl font-bold break-words', tone === 'green' ? 'text-[#1F6E4A]' : 'text-dgf-ink')}>
                <CountUp value={value} /> <span className="text-xs font-medium text-dgf-muted">{unit}</span>
            </p>
        </div>
    );
}

function Chip({ children, onClick, tone }: { children: ReactNode; onClick?: () => void; tone?: 'alert' | 'green' }) {
    const cls = cn('rounded-full px-3 py-1 font-semibold', tone === 'alert' ? 'bg-dgf-danger-soft text-dgf-danger' : tone === 'green' ? 'bg-[#EAF5EE] text-[#1F6E4A]' : 'bg-white/90 text-dgf-ink');
    return onClick ? (
        <button type="button" onClick={onClick} className={cn(cls, 'hover:ring-1 hover:ring-[#E98735]')}>
            {children}
        </button>
    ) : (
        <span className={cls}>{children}</span>
    );
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
    return (
        <section className="min-w-0 rounded-3xl bg-[#FAF6F0] p-5 ring-1 ring-[#EFE6DA]">
            <h2 className="text-sm font-bold">{title}</h2>
            {hint && <p className="mb-3 text-xs text-dgf-muted">{hint}</p>}
            {children}
        </section>
    );
}

function Bars({ groups, onPick }: { groups: Group[]; onPick: (label: string) => void }) {
    if (!groups.length) return <p className="text-sm text-dgf-muted">Aucune donnée.</p>;
    const max = Math.max(...groups.map((g) => g.envelope), 1);
    return (
        <ul className="grid grid-cols-1 gap-2.5">
            {groups.slice(0, 7).map((g) => (
                <li key={g.label}>
                    <button type="button" onClick={() => onPick(g.label)} className="block w-full rounded-lg px-1 py-0.5 text-left hover:bg-white/70" title={`${clean(g.label)} : ${money(g.envelope)}, décaissé ${money(g.disbursed)}`}>
                        <span className="flex items-baseline justify-between gap-2 text-sm">
                            <span className="min-w-0 truncate">{clean(g.label)}</span>
                            <span className="dgf-num shrink-0 text-xs font-semibold">
                                {moneyShort(g.envelope)} · {pct(g.envelope ? (g.disbursed / g.envelope) * 100 : null)}
                            </span>
                        </span>
                        <span className="mt-1 block h-2.5 overflow-hidden rounded-full bg-white" style={{ width: `${Math.max((g.envelope / max) * 100, 4)}%` }}>
                            <span className="block h-full rounded-full bg-gradient-to-r from-[#E98735] to-[#F19A50]" style={{ width: `${g.envelope ? (g.disbursed / g.envelope) * 100 : 0}%` }} />
                        </span>
                    </button>
                </li>
            ))}
        </ul>
    );
}

function FilterPanel({ filters, options, go }: { filters: Props['filters']; options: Props['options']; go: (n: Record<string, string | undefined>) => void }) {
    const year = new Date().getFullYear();
    const fields: [string, string, { id: number | string; label: string }[]][] = [
        ['ministry_id', 'Ministère', options.ministries],
        ['sector_id', 'Secteur', options.sectors],
        ['donor_id', 'Bailleur', options.donors],
        ['status', 'Statut', Object.entries(options.statuses).map(([id, label]) => ({ id, label }))],
        ['programme_id', 'Programme', options.programmes.map((p) => ({ id: p.id, label: p.name }))],
        ['responsible_user_id', 'Chargé de portefeuille', options.managers.map((m) => ({ id: m.id, label: m.name }))],
        ['zone_id', 'Zone géographique', options.zones],
        ['year', 'Année de démarrage', Array.from({ length: 8 }, (_, i) => ({ id: String(year - 6 + i), label: String(year - 6 + i) }))],
    ];
    return (
        <div className="grid gap-3 rounded-3xl bg-[#FAF6F0] p-4 ring-1 ring-[#EFE6DA] sm:grid-cols-2 lg:grid-cols-4">
            {fields.map(([key, label, opts]) => (
                <label key={key} className="grid min-w-0 gap-1 text-xs font-semibold text-dgf-muted">
                    {label}
                    <SelectInput value={filters[key] ?? ''} onChange={(e) => go({ [key]: e.target.value || undefined })} className="h-9 min-w-0 text-sm">
                        <option value="">Tous</option>
                        {opts.map((o) => (
                            <option key={o.id} value={o.id}>
                                {clean(o.label)}
                            </option>
                        ))}
                    </SelectInput>
                </label>
            ))}
            <Btn variant="ghost" icon={X} className="justify-self-start sm:col-span-2 lg:col-span-4" onClick={() => go({ ministry_id: undefined, sector_id: undefined, donor_id: undefined, status: undefined, programme_id: undefined, responsible_user_id: undefined, zone_id: undefined, year: undefined, q: undefined })}>
                Réinitialiser les filtres
            </Btn>
        </div>
    );
}

function Steps({ status }: { status: string }) {
    const main = ORDER.filter((k) => k !== 'suspendu' && k !== 'proroge');
    const at = main.indexOf(['suspendu', 'proroge'].includes(status) ? 'en_execution' : status);
    return (
        <div className="flex gap-0.5" aria-label={`Cycle de vie : ${statusLabel(status)}`}>
            {main.map((k, i) => (
                <span key={k} title={statusLabel(k)} className={cn('h-1.5 flex-1 rounded-full', i < at ? 'bg-[#F19A50]' : i === at ? (status === 'suspendu' ? 'bg-dgf-danger' : 'bg-[#E98735]') : 'bg-[#EFEEEA]')} />
            ))}
        </div>
    );
}

function ProjectCard({ r }: { r: Row }) {
    const late = r.deadline !== null && new Date(r.deadline) < new Date();
    return (
        <li>
            <Link href={`/projets/${r.id}`} className="group flex h-full flex-col gap-3 rounded-3xl bg-white p-5 ring-1 ring-[#E8E7E3] transition hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-22px_rgba(201,104,30,0.6)] hover:ring-[#F2D3B4]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#FFF1E5] px-2 py-0.5 font-mono text-[0.7rem] font-bold text-[#9C5118]">{r.code}</span>
                    <StatusPill status={r.status} />
                </div>
                <p className="line-clamp-2 font-semibold break-words group-hover:text-[#9C5118]" title={r.title}>
                    {clean(r.title)}
                </p>
                <p className="text-xs break-words text-dgf-muted">
                    {clean(r.ministry)} · {r.donors.map((d) => clean(d.label)).join(', ') || '—'}
                </p>
                <Steps status={r.status} />
                <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                        <p className="text-dgf-muted">Financier</p>
                        <p className="dgf-num text-base font-bold">{pct(r.rate)}</p>
                        <span className="mt-1 block h-1.5 rounded-full bg-[#F1EFEA]">
                            <span className="block h-full rounded-full bg-[#E98735]" style={{ width: `${Math.min(Number(r.rate ?? 0), 100)}%` }} />
                        </span>
                    </div>
                    <div>
                        <p className="text-dgf-muted">Physique</p>
                        <p className="dgf-num text-base font-bold">{pct(r.physical)}</p>
                        <span className="mt-1 block h-1.5 rounded-full bg-[#F1EFEA]">
                            <span className="block h-full rounded-full bg-[#27865B]" style={{ width: `${Math.min(r.physical ?? 0, 100)}%` }} />
                        </span>
                    </div>
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#F1EFEA] pt-3 text-xs">
                    <span className="text-dgf-muted">
                        Reste <b className="text-dgf-ink">{moneyShort(r.remaining)}</b> FCFA
                    </span>
                    <span className={cn(late ? 'font-semibold text-dgf-danger' : 'text-dgf-muted')}>{r.deadline ? `limite ${date(r.deadline)}` : 'pas d’échéance'}</span>
                    {(r.suspensionRisk || r.highRisks > 0) && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-dgf-danger-soft px-2 py-0.5 font-semibold text-dgf-danger">
                            <AlertTriangle className="size-3" /> {r.suspensionRisk ? 'suspension' : `${r.highRisks} risque(s)`}
                        </span>
                    )}
                </div>
            </Link>
        </li>
    );
}

function ProjectTable({ rows, go, filters }: { rows: Row[]; go: (n: Record<string, string | undefined>) => void; filters: Props['filters'] }) {
    const sortBy = (key: string) => go({ sort: key, dir: filters.sort === key && filters.dir !== 'desc' ? 'desc' : 'asc' });
    const H = ({ k, children, right }: { k: string; children: ReactNode; right?: boolean }) => (
        <th className={cn('px-3 py-2.5 font-semibold', right && 'text-right')}>
            <button type="button" onClick={() => sortBy(k)} className="inline-flex items-center gap-1 uppercase hover:text-dgf-ink">
                {children} <ArrowDownUp className={cn('size-3', filters.sort === k ? 'text-[#C9681E]' : 'opacity-40')} />
            </button>
        </th>
    );
    return (
        <div className="overflow-x-auto rounded-3xl bg-white ring-1 ring-[#E8E7E3]">
            <table className="w-full min-w-[980px] text-sm">
                <thead>
                    <tr className="border-b border-[#E8E7E3] bg-[#FAF6F0] text-left text-[0.66rem] tracking-wide text-dgf-muted">
                        <H k="title">Projet</H>
                        <th className="px-3 py-2.5 font-semibold uppercase">Statut</th>
                        <H k="envelope" right>Enveloppe</H>
                        <H k="rate">Financier</H>
                        <H k="physical" right>Physique</H>
                        <H k="remaining" right>Reste</H>
                        <H k="deadline" right>Échéance</H>
                        <th className="px-4 py-2.5 font-semibold uppercase">Risque</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFEA]">
                    {rows.map((r) => (
                        <tr key={r.id} className="hover:bg-dgf-orange-wash">
                            <td className="max-w-80 px-3 py-2.5">
                                <Link href={`/projets/${r.id}`} className="block">
                                    <span className="block font-semibold break-words hover:text-[#9C5118]">{clean(r.title)}</span>
                                    <span className="block text-xs break-words text-dgf-muted">
                                        <span className="font-mono">{r.code}</span> · {clean(r.ministry)} · {r.donors.map((d) => clean(d.label)).join(', ')}
                                    </span>
                                </Link>
                            </td>
                            <td className="px-3 py-2.5">
                                <StatusPill status={r.status} />
                            </td>
                            <td className="dgf-num px-3 py-2.5 text-right" title={money(r.envelope)}>
                                {moneyShort(r.envelope)}
                            </td>
                            <td className="w-40 px-3 py-2.5">
                                <div className="flex items-center gap-2">
                                    <div className="flex-1">
                                        <ExecutionBar compact ceiling={Number(r.envelope)} disbursed={Number(r.disbursed)} committed={Number(r.committed)} />
                                    </div>
                                    <span className="dgf-num w-10 text-right text-xs font-semibold">{pct(r.rate)}</span>
                                </div>
                            </td>
                            <td className="dgf-num px-3 py-2.5 text-right">{pct(r.physical)}</td>
                            <td className="dgf-num px-3 py-2.5 text-right">{moneyShort(r.remaining)}</td>
                            <td className="dgf-num px-3 py-2.5 text-right whitespace-nowrap">{date(r.deadline)}</td>
                            <td className="px-4 py-2.5">
                                {r.suspensionRisk ? <span className="text-xs font-semibold text-dgf-danger">Suspension</span> : r.highRisks ? <span className="text-xs font-semibold text-[#9C5118]">{r.highRisks} élevé(s)</span> : <span className="text-xs text-dgf-muted">—</span>}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
