import { CountUp } from '@/components/dgf/count-up';
import { Btn, SelectInput } from '@/components/dgf/form';
import { BFA, CIV, GHA, GIN, LBR, MLI } from '@/components/dgf/geo-ci';
import { Kpi, Ring } from '@/components/dgf/kpi';
import { DemoNotice, PageHead, StatusPill } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { LIFECYCLE, moneyShort, pct, statusLabel } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { ArrowLeft, Briefcase, Download, HandCoins, Layers, Map as MapIcon, MapPin, Maximize2, Minus, Plus, Printer, SlidersHorizontal, Wallet, X } from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';

type Zone = { id: number; code: string; label: string; level: string; lat: number; lng: number };
type Project = { id: number; code: string; title: string; status: string; sector: string | null; ministry: string | null; programme: string | null; donors: string[]; zones: number[]; startYear: number | null; envelope: number; disbursed: number };
type Props = { zones: Zone[]; projects: Project[] };
type View = { x: number; y: number; w: number; h: number };
type Metric = 'envelope' | 'count' | 'disbursed';
type Filters = { sector: string; ministry: string; donor: string; status: string; programme: string; year: string };

// Same projection as geo-ci.ts (equirectangular, 118 units per degree, cos 7.5°N).
const project = (lng: number, lat: number): [number, number] => [720 + (lng + 8.61) * 118 * Math.cos((7.5 * Math.PI) / 180), 60 + (10.74 - lat) * 118];
const FULL: View = { x: 690, y: 30, w: 790, h: 820 };
const EMPTY: Filters = { sector: '', ministry: '', donor: '', status: '', programme: '', year: '' };
const clean = (s: string | null | undefined) => (s ?? '—').replace(/\s*\((démonstration|fictif)\)|\s*—\s*(fictif|démonstration)$/gu, '');
const NEIGHBOURS: [string, number, number][] = [['GUINÉE', -8.3, 9.9], ['LIBERIA', -8.4, 6.0], ['MALI', -6.4, 10.62], ['BURKINA FASO', -3.6, 10.5], ['GHANA', -2.75, 7.4]];
const DOT: Record<string, string> = { en_maturation: '#C9C4BB', signe: '#F6B47A', en_vigueur: '#F19A50', en_execution: '#E98735', suspendu: '#B42318', proroge: '#C2410C', en_cloture: '#4FA67B', cloture: '#27865B' };
const METRICS: { key: Metric; label: string; icon: typeof Wallet }[] = [
    { key: 'envelope', label: 'Enveloppe', icon: Wallet },
    { key: 'disbursed', label: 'Décaissé', icon: HandCoins },
    { key: 'count', label: 'Projets', icon: Briefcase },
];

export default function Cartography({ zones, projects }: Props) {
    const [f, setF] = useState<Filters>(EMPTY);
    const [metric, setMetric] = useState<Metric>('envelope');
    const [selected, setSelected] = useState<number | null>(null);
    const [hover, setHover] = useState<number | null>(null);
    const [view, target, setTarget, setViewNow] = useAnimatedView(FULL);
    const box = useRef<HTMLDivElement>(null);
    const svg = useRef<SVGSVGElement>(null);
    const drag = useRef<{ x: number; y: number; view: View; moved: boolean } | null>(null);

    const options = useMemo(() => {
        const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'fr'));
        return { sector: uniq(projects.map((p) => p.sector)), ministry: uniq(projects.map((p) => p.ministry)), donor: uniq(projects.flatMap((p) => p.donors)), programme: uniq(projects.map((p) => p.programme)), year: uniq(projects.map((p) => (p.startYear ? String(p.startYear) : null))) };
    }, [projects]);

    const shown = projects.filter((p) => (!f.sector || p.sector === f.sector) && (!f.ministry || p.ministry === f.ministry) && (!f.donor || p.donors.includes(f.donor)) && (!f.status || p.status === f.status) && (!f.programme || p.programme === f.programme) && (!f.year || String(p.startYear) === f.year));
    // A multi-region project counts in each of its regions (amounts are not additive across regions).
    const byZone = zones.map((z) => {
        const ps = shown.filter((p) => p.zones.includes(z.id));
        const envelope = ps.reduce((a, p) => a + p.envelope, 0);
        const disbursed = ps.reduce((a, p) => a + p.disbursed, 0);
        return { ...z, projects: ps, envelope, disbursed, rate: envelope ? (disbursed / envelope) * 100 : null, xy: project(z.lng, z.lat) };
    });
    const size = (z: (typeof byZone)[number]) => (metric === 'count' ? z.projects.length : metric === 'disbursed' ? z.disbursed : z.envelope);
    const max = Math.max(...byZone.map(size), 1);
    const radius = (z: (typeof byZone)[number]) => (z.projects.length ? 12 + Math.sqrt(size(z) / max) * 32 : 6);
    const current = byZone.find((z) => z.id === selected) ?? null;
    const hovered = byZone.find((z) => z.id === hover) ?? null;
    const totalEnvelope = shown.reduce((a, p) => a + p.envelope, 0);
    const totalDisbursed = shown.reduce((a, p) => a + p.disbursed, 0);
    const activeFilters = Object.values(f).filter(Boolean).length;
    const scale = FULL.w / view.w;
    // marks shrink as the map zooms in, so they stay readable instead of swallowing the regions
    const k = 1 / Math.pow(scale, 0.75);
    const at = (x: number, y: number) => `translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})`;

    const select = (id: number | null) => {
        setSelected(id);
        const z = byZone.find((x) => x.id === id);
        if (!z) return setTarget(FULL);
        const w = 360;
        const h = (w / FULL.w) * FULL.h;
        setTarget({ x: z.xy[0] - w / 2, y: z.xy[1] - h / 2, w, h });
    };
    const zoomAt = (factor: number, cx = target.x + target.w / 2, cy = target.y + target.h / 2) => {
        const w = Math.min(FULL.w * 1.1, Math.max(160, target.w * factor));
        const k = w / target.w;
        setTarget({ x: cx - (cx - target.x) * k, y: cy - (cy - target.y) * k, w, h: (w / FULL.w) * FULL.h });
    };
    const toSvg = (clientX: number, clientY: number) => {
        const r = svg.current!.getBoundingClientRect();
        return [view.x + ((clientX - r.left) / r.width) * view.w, view.y + ((clientY - r.top) / r.height) * view.h];
    };

    // wheel zoom around the cursor (non-passive to keep the page from scrolling)
    useEffect(() => {
        const el = svg.current;
        if (!el) return;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const [cx, cy] = toSvg(e.clientX, e.clientY);
            zoomAt(e.deltaY > 0 ? 1.18 : 0.85, cx, cy);
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    });

    const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
        drag.current = { x: e.clientX, y: e.clientY, view, moved: false };
    };
    const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
        const d = drag.current;
        if (!d) return;
        const r = svg.current!.getBoundingClientRect();
        const dx = ((e.clientX - d.x) / r.width) * d.view.w;
        const dy = ((e.clientY - d.y) / r.height) * d.view.h;
        if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
        if (!d.moved) svg.current!.setPointerCapture(e.pointerId);
        d.moved = true;
        setViewNow({ ...d.view, x: d.view.x - dx, y: d.view.y - dy });
    };
    const onUp = () => {
        setTimeout(() => (drag.current = null), 0);
    };

    const exportCsv = () => {
        const rows = [['Région', 'Projets', 'Enveloppe FCFA', 'Décaissé FCFA', 'Latitude', 'Longitude'], ...byZone.map((z) => [z.label, z.projects.length, Math.round(z.envelope), Math.round(z.disbursed), z.lat, z.lng])];
        const blob = new Blob(['﻿' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'cartographie-regions.csv' });
        a.click();
        URL.revokeObjectURL(a.href);
    };

    // tooltip position in container pixels
    const tip = (() => {
        if (!hovered || !svg.current || !box.current) return null;
        const r = svg.current.getBoundingClientRect();
        const b = box.current.getBoundingClientRect();
        return { left: r.left - b.left + ((hovered.xy[0] - view.x) / view.w) * r.width, top: r.top - b.top + ((hovered.xy[1] - view.y) / view.h) * r.height - (radius(hovered) / view.w) * r.width * k - 12 };
    })();

    return (
        <AppLayout breadcrumbs={[{ title: 'Cartographie', href: '/cartographie' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={MapIcon}
                    eyebrow="Module 10 · Cartographie interactive"
                    title="Répartition territoriale des investissements"
                    meta="Projets de votre périmètre par région d’intervention · molette pour zoomer, glisser pour se déplacer, cliquer une région pour l’explorer"
                    actions={
                        <>
                            <Btn variant="secondary" icon={Download} onClick={exportCsv}>Données (CSV)</Btn>
                            <Btn variant="secondary" icon={Printer} onClick={() => window.print()}>Imprimer</Btn>
                        </>
                    }
                />
                <DemoNotice />

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Kpi icon={Briefcase} tone="orange" label="Projets affichés" value={`${shown.length} / ${projects.length}`} note={activeFilters ? `${activeFilters} filtre(s) actif(s)` : 'tout le périmètre'} />
                    <Kpi icon={Wallet} tone="orange" label="Enveloppe affichée" value={moneyShort(totalEnvelope)} unit="FCFA" note="contre-valeur FCFA" />
                    <Kpi icon={HandCoins} tone="green" label="Décaissé" value={moneyShort(totalDisbursed)} unit="FCFA" note="cumul des projets affichés" aside={<Ring value={totalEnvelope ? (totalDisbursed / totalEnvelope) * 100 : null} color="#27865B" />} />
                    <Kpi icon={MapPin} tone="green" label="Régions couvertes" value={`${byZone.filter((z) => z.projects.length).length} / ${zones.length}`} note="régions référencées" />
                </div>

                <div className="flex flex-wrap items-end gap-3 rounded-3xl bg-gradient-to-r from-[#FFF1E5] via-[#FFF8F1] to-[#EAF5EE] p-4 ring-1 ring-[#F2D3B4]">
                    <span className="flex items-center gap-2 self-center text-sm font-bold text-[#9C5118]"><SlidersHorizontal className="size-4" /> Filtres</span>
                    {([['sector', 'Secteur', options.sector], ['ministry', 'Ministère', options.ministry], ['donor', 'Bailleur', options.donor], ['programme', 'Programme', options.programme], ['year', 'Démarrage', options.year]] as const).map(([key, label, opts]) => (
                        <label key={key} className="grid min-w-36 flex-1 gap-1 text-[0.7rem] font-semibold text-[#5F6B7C]">
                            {label}
                            <SelectInput value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} className={cn('h-9 min-w-0 text-xs', f[key] ? 'bg-[#E98735] font-semibold text-[#273142]' : 'bg-white/90')}>
                                <option value="">Tous</option>
                                {opts.map((o) => <option key={o} value={o}>{clean(o)}</option>)}
                            </SelectInput>
                        </label>
                    ))}
                    <label className="grid min-w-36 flex-1 gap-1 text-[0.7rem] font-semibold text-[#5F6B7C]">
                        Statut
                        <SelectInput value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className={cn('h-9 min-w-0 text-xs', f.status ? 'bg-[#E98735] font-semibold text-[#273142]' : 'bg-white/90')}>
                            <option value="">Tous</option>
                            {LIFECYCLE.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                        </SelectInput>
                    </label>
                    {activeFilters > 0 && <Btn variant="ghost" icon={X} className="h-9" onClick={() => setF(EMPTY)}>Effacer</Btn>}
                </div>

                <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
                    {/* ------------------------------------------------------------ map */}
                    <div ref={box} className="relative min-w-0 overflow-hidden rounded-3xl ring-1 ring-[#CFE3E6] dark:ring-white/10">
                        <svg
                            ref={svg}
                            viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
                            className={cn('block aspect-[790/820] max-h-[78vh] w-full touch-none select-none dark:brightness-[.8] dark:saturate-[.9]', drag.current?.moved ? 'cursor-grabbing' : 'cursor-grab')}
                            role="img"
                            aria-label="Carte de la Côte d’Ivoire : projets et enveloppes par région"
                            onPointerDown={onDown}
                            onPointerMove={onMove}
                            onPointerUp={onUp}
                            onPointerLeave={onUp}
                            onDoubleClick={() => select(null)}
                        >
                            <defs>
                                <linearGradient id="sea" x1="0" x2="0" y1="0" y2="1">
                                    <stop offset="0" stopColor="#EEF6F3" />
                                    <stop offset="1" stopColor="#CFE6EA" />
                                </linearGradient>
                                <linearGradient id="land" x1="0" x2="1" y1="0" y2="1">
                                    <stop offset="0" stopColor="#FFFFFF" />
                                    <stop offset="0.55" stopColor="#FFF6EC" />
                                    <stop offset="1" stopColor="#FCE6CF" />
                                </linearGradient>
                                <radialGradient id="bubble" cx="0.35" cy="0.3" r="0.75">
                                    <stop offset="0" stopColor="#FFC089" />
                                    <stop offset="0.6" stopColor="#F19A50" />
                                    <stop offset="1" stopColor="#E07A2A" />
                                </radialGradient>
                                <radialGradient id="bubble-on" cx="0.35" cy="0.3" r="0.75">
                                    <stop offset="0" stopColor="#FFB070" />
                                    <stop offset="1" stopColor="#C9681E" />
                                </radialGradient>
                                <filter id="lift" x="-20%" y="-20%" width="140%" height="140%">
                                    <feDropShadow dx="0" dy="6" stdDeviation="9" floodColor="#9C5118" floodOpacity="0.22" />
                                </filter>
                                <pattern id="grid" width="59" height="59" patternUnits="userSpaceOnUse">
                                    <path d="M59 0H0V59" fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1" />
                                </pattern>
                            </defs>
                            <rect x={FULL.x - 900} y={FULL.y - 900} width={FULL.w + 1800} height={FULL.h + 1800} fill="url(#sea)" />
                            <rect x={FULL.x - 900} y={FULL.y - 900} width={FULL.w + 1800} height={FULL.h + 1800} fill="url(#grid)" />
                            <g fill="#F7F4EE" stroke="#DCD6CC" strokeWidth={1.2 / scale}>
                                {[GIN, LBR, MLI, BFA, GHA].map((d, i) => <path key={i} d={d} />)}
                            </g>
                            {NEIGHBOURS.map(([n, lng, lat]) => {
                                const [x, y] = project(lng, lat);
                                return <text key={n} x={x} y={y} textAnchor="middle" fontSize={13 / Math.sqrt(scale)} letterSpacing="3" fontWeight="600" fill="#A8A196">{n}</text>;
                            })}
                            {(() => {
                                const [x, y] = project(-5.2, 3.95);
                                return <text x={x} y={y} textAnchor="middle" fontSize={17 / Math.sqrt(scale)} fontStyle="italic" fill="#6E9AA3">Golfe de Guinée</text>;
                            })()}
                            <path d={CIV} fill="url(#land)" stroke="#E98735" strokeWidth={2.4 / scale} strokeLinejoin="round" filter="url(#lift)" />

                            {/* bubbles: area ∝ metric, green arc = disbursement rate, count in the centre */}
                            {[...byZone].sort((a, b) => radius(b) - radius(a)).map((z) => {
                                const [x, y] = z.xy;
                                const r = radius(z);
                                const on = z.id === selected;
                                const hot = z.id === hover;
                                const arc = 2 * Math.PI * (r + 5);
                                return (
                                    <g
                                        key={z.id}
                                        role="button"
                                        tabIndex={0}
                                        aria-label={`${z.label} : ${z.projects.length} projet(s), ${moneyShort(z.envelope)} FCFA, décaissé ${pct(z.rate)}`}
                                        aria-pressed={on}
                                        className="cursor-pointer outline-none"
                                        onClick={() => !drag.current?.moved && select(on ? null : z.id)}
                                        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && select(on ? null : z.id)}
                                        onPointerEnter={() => setHover(z.id)}
                                        onPointerLeave={() => setHover(null)}
                                        onFocus={() => setHover(z.id)}
                                        onBlur={() => setHover(null)}
                                        style={{ transformOrigin: `${x}px ${y}px`, transform: hot && !on ? 'scale(1.08)' : undefined, transition: 'transform 180ms ease-out' }}
                                    >
                                        <g transform={at(x, y)}>
                                        {on && <circle cx={x} cy={y} r={r + 10} fill="none" stroke="#E98735" strokeWidth="2" className="dgf-pulse" style={{ transformOrigin: `${x}px ${y}px` }} />}
                                        {z.projects.length > 0 ? (
                                            <>
                                                <circle cx={x} cy={y} r={r + 5} fill="#FFFFFF" fillOpacity="0.85" />
                                                <circle cx={x} cy={y} r={r + 5} fill="none" stroke="#EAF5EE" strokeWidth="5" />
                                                {z.rate !== null && <circle cx={x} cy={y} r={r + 5} fill="none" stroke="#27865B" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(Math.min(z.rate, 100) / 100) * arc} ${arc}`} transform={`rotate(-90 ${x} ${y})`} />}
                                                <circle cx={x} cy={y} r={r} fill={on ? 'url(#bubble-on)' : 'url(#bubble)'} stroke="#FFFFFF" strokeWidth="2" />
                                                <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="middle" fontSize={Math.max(12, r * 0.55)} fontWeight="800" fill="#273142">{z.projects.length}</text>
                                            </>
                                        ) : (
                                            <circle cx={x} cy={y} r={r} fill="#FFFFFF" stroke="#C9C4BB" strokeWidth="1.5" strokeDasharray="3 2" />
                                        )}
                                        <text x={x} y={y + r + 22} textAnchor="middle" fontSize={14} fontWeight="700" fill="#273142" stroke="#FFFFFF" strokeWidth="4" paintOrder="stroke">{z.label}</text>
                                        </g>
                                    </g>
                                );
                            })}

                            {/* projects of the selected region, as a constellation around its bubble */}
                            {current && <g transform={at(current.xy[0], current.xy[1])}>{current.projects.map((p, i) => {
                                const n = current.projects.length;
                                const a = (i / n) * Math.PI * 2 - Math.PI / 2;
                                const rr = radius(current) + 34;
                                const [cx, cy] = current.xy;
                                const px = cx + Math.cos(a) * rr;
                                const py = cy + Math.sin(a) * rr;
                                return (
                                    <Link key={p.id} href={`/projets/${p.id}`} aria-label={`${p.code} — ${clean(p.title)}`}>
                                        <line x1={cx + Math.cos(a) * (radius(current) + 8)} y1={cy + Math.sin(a) * (radius(current) + 8)} x2={px} y2={py} stroke="#E98735" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 3" />
                                        <circle cx={px} cy={py} r="7.5" fill={DOT[p.status] ?? '#C9C4BB'} stroke="#FFFFFF" strokeWidth="2.5" className="dgf-pop" style={{ animationDelay: `${i * 45}ms`, transformOrigin: `${px}px ${py}px` }}>
                                            <title>{`${p.code} · ${clean(p.title)} · ${statusLabel(p.status)} · ${moneyShort(p.envelope)} FCFA`}</title>
                                        </circle>
                                    </Link>
                                );
                            })}</g>}
                        </svg>

                        {/* hover card */}
                        {hovered && tip && (
                            <div className="pointer-events-none absolute z-10 w-56 -translate-x-1/2 -translate-y-full rounded-2xl bg-white/95 p-3 text-xs shadow-[0_18px_40px_-18px_rgba(39,49,66,0.55)] ring-1 ring-[#F2D3B4] backdrop-blur" style={{ left: tip.left, top: tip.top }}>
                                <p className="text-sm font-bold text-[#273142]">{hovered.label}</p>
                                <p className="text-dgf-muted">{hovered.projects.length} projet(s) · {hovered.level}</p>
                                <div className="mt-2 grid grid-cols-2 gap-2">
                                    <span><span className="block text-[0.65rem] text-dgf-muted">Enveloppe</span><b className="dgf-num">{moneyShort(hovered.envelope)}</b></span>
                                    <span><span className="block text-[0.65rem] text-dgf-muted">Décaissé</span><b className="dgf-num text-[#1F6E4A]">{pct(hovered.rate)}</b></span>
                                </div>
                                <span className="mt-2 block h-1.5 rounded-full bg-[#F1EFEA]"><span className="block h-full rounded-full bg-gradient-to-r from-[#27865B] to-[#4FA67B]" style={{ width: `${Math.min(hovered.rate ?? 0, 100)}%` }} /></span>
                                <span aria-hidden className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 bg-white ring-1 ring-[#F2D3B4] [clip-path:polygon(100%_0,100%_100%,0_100%)]" />
                            </div>
                        )}

                        {/* metric switch */}
                        <div className="absolute top-3 left-3 flex rounded-2xl bg-white/90 p-1 shadow-sm ring-1 ring-[#E8E7E3] backdrop-blur" role="radiogroup" aria-label="Taille des cercles">
                            {METRICS.map((m) => (
                                <button key={m.key} type="button" role="radio" aria-checked={metric === m.key} onClick={() => setMetric(m.key)} className={cn('inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold transition', metric === m.key ? (m.key === 'disbursed' ? 'bg-[#27865B] text-white' : 'bg-[#E98735] text-[#273142]') : 'text-[#5F6B7C] hover:bg-[#FFF1E5]')}>
                                    <m.icon className="size-3.5" /> <span className="hidden sm:inline">{m.label}</span>
                                </button>
                            ))}
                        </div>

                        {/* zoom controls */}
                        <div className="absolute top-3 right-3 flex flex-col overflow-hidden rounded-2xl bg-white/90 shadow-sm ring-1 ring-[#E8E7E3] backdrop-blur">
                            <button type="button" aria-label="Zoomer" onClick={() => zoomAt(0.7)} className="flex size-9 items-center justify-center hover:bg-[#FFF1E5]"><Plus className="size-4" /></button>
                            <button type="button" aria-label="Dézoomer" onClick={() => zoomAt(1.4)} className="flex size-9 items-center justify-center border-y border-[#EFEEEA] hover:bg-[#FFF1E5]"><Minus className="size-4" /></button>
                            <button type="button" aria-label="Vue d’ensemble" onClick={() => select(null)} className="flex size-9 items-center justify-center hover:bg-[#EAF5EE]"><Maximize2 className="size-4" /></button>
                        </div>

                        {/* legend */}
                        <div className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] rounded-2xl bg-white/90 px-3 py-2 text-[0.68rem] text-[#5F6B7C] shadow-sm ring-1 ring-[#E8E7E3] backdrop-blur">
                            <p className="mb-1 flex items-center gap-1.5 font-bold text-[#273142]"><Layers className="size-3.5" /> Lecture</p>
                            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span className="flex items-center gap-1.5"><i className="size-3 rounded-full bg-gradient-to-br from-[#FFC089] to-[#E07A2A]" /> {METRICS.find((m) => m.key === metric)!.label} (surface)</span>
                                <span className="flex items-center gap-1.5"><i className="size-3 rounded-full border-[3px] border-[#27865B]" /> part décaissée</span>
                                <span className="flex items-center gap-1.5"><i className="size-3 rounded-full border border-dashed border-[#C9C4BB] bg-white" /> sans projet</span>
                            </p>
                            <p className="mt-1 text-[0.6rem] text-dgf-muted">Contours : Natural Earth (domaine public) · positions : chefs-lieux de région</p>
                        </div>
                    </div>

                    {/* ------------------------------------------------------------ side panel */}
                    <aside className="flex min-w-0 flex-col gap-4">
                        {!current ? (
                            <section className="rounded-3xl bg-[#FAF6F0] p-5 ring-1 ring-[#EFE6DA]">
                                <h2 className="text-sm font-bold">Classement des régions</h2>
                                <p className="mb-3 text-xs text-dgf-muted">par {METRICS.find((m) => m.key === metric)!.label.toLowerCase()} · cliquer pour explorer</p>
                                <ol className="grid gap-1.5">
                                    {[...byZone].sort((a, b) => size(b) - size(a)).map((z, i) => (
                                        <li key={z.id}>
                                            <button type="button" onClick={() => select(z.id)} onPointerEnter={() => setHover(z.id)} onPointerLeave={() => setHover(null)} className="group grid w-full grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-white px-3 py-2 text-left ring-1 ring-[#EFEEEA] transition hover:ring-[#E98735]">
                                                <span className={cn('flex size-6 items-center justify-center rounded-full text-[0.65rem] font-bold', i < 3 && z.projects.length ? 'bg-[#E98735] text-[#273142]' : 'bg-[#F4F3F0] text-[#5F6B7C]')}>{i + 1}</span>
                                                <span className="min-w-0">
                                                    <span className="block truncate text-sm font-semibold group-hover:text-[#9C5118]">{z.label}</span>
                                                    <span className="mt-1 block h-1.5 rounded-full bg-[#F1EFEA]">
                                                        <span className={cn('block h-full rounded-full transition-[width] duration-700', metric === 'disbursed' ? 'bg-[#27865B]' : 'bg-gradient-to-r from-[#E98735] to-[#F19A50]')} style={{ width: `${(size(z) / max) * 100}%` }} />
                                                    </span>
                                                </span>
                                                <span className="dgf-num text-right text-xs font-bold">{metric === 'count' ? z.projects.length : moneyShort(size(z))}<span className="block text-[0.62rem] font-normal text-dgf-muted">{z.projects.length} proj.</span></span>
                                            </button>
                                        </li>
                                    ))}
                                </ol>
                            </section>
                        ) : (
                            <RegionPanel z={current} onBack={() => select(null)} />
                        )}
                    </aside>
                </div>

                <details className="rounded-3xl bg-[#FAF6F0] ring-1 ring-[#EFE6DA]">
                    <summary className="cursor-pointer px-5 py-3 text-sm font-bold">Vue tabulaire de la carte (accessibilité)</summary>
                    <div className="overflow-x-auto px-5 pb-4">
                        <table className="w-full min-w-[560px] text-sm">
                            <thead>
                                <tr className="text-left text-[0.68rem] tracking-wide text-dgf-muted uppercase">
                                    <th className="py-2">Région</th><th className="py-2 text-right">Projets</th><th className="py-2 text-right">Enveloppe</th><th className="py-2 text-right">Décaissé</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EFE6DA]">
                                {[...byZone].sort((a, b) => b.envelope - a.envelope).map((z) => (
                                    <tr key={z.id} onClick={() => select(z.id)} className={cn('cursor-pointer hover:bg-white', z.id === selected && 'bg-[#FFF1E5]')}>
                                        <td className="py-2 font-medium">{z.label}</td>
                                        <td className="dgf-num py-2 text-right">{z.projects.length}</td>
                                        <td className="dgf-num py-2 text-right">{moneyShort(z.envelope)}</td>
                                        <td className="dgf-num py-2 text-right">{pct(z.rate)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </details>
            </div>
        </AppLayout>
    );
}

function RegionPanel({ z, onBack }: { z: { label: string; level: string; projects: Project[]; envelope: number; disbursed: number; rate: number | null }; onBack: () => void }) {
    const sectors = Object.entries(z.projects.reduce<Record<string, number>>((acc, p) => ({ ...acc, [clean(p.sector)]: (acc[clean(p.sector)] ?? 0) + p.envelope }), {})).sort((a, b) => b[1] - a[1]);
    const SECTOR = ['#E98735', '#27865B', '#F19A50', '#4FA67B', '#C9681E', '#9DD0B2', '#F6B47A'];
    const donors = [...new Set(z.projects.flatMap((p) => p.donors))];
    return (
        <div key={z.label} className="dgf-rise flex flex-col gap-4">
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#E98735] via-[#F19A50] to-[#F6B47A] p-5 text-[#273142]">
                <span aria-hidden className="absolute -right-10 -bottom-12 size-40 rounded-full bg-[#27865B]/25 blur-sm" />
                <button type="button" onClick={onBack} className="relative mb-2 inline-flex items-center gap-1 rounded-full bg-white/50 px-2.5 py-1 text-xs font-semibold hover:bg-white/80"><ArrowLeft className="size-3.5" /> Classement</button>
                <p className="relative text-[0.7rem] font-bold tracking-widest uppercase opacity-70">Région d’intervention</p>
                <h2 className="relative font-serif text-2xl font-bold">{z.label}</h2>
                <div className="relative mt-3 flex items-center gap-4">
                    <div className="grid flex-1 grid-cols-2 gap-3">
                        <div className="rounded-2xl bg-white/55 px-3 py-2"><p className="text-[0.65rem] font-semibold opacity-70">Projets</p><p className="dgf-num font-serif text-2xl font-bold"><CountUp value={z.projects.length} /></p></div>
                        <div className="rounded-2xl bg-white/55 px-3 py-2"><p className="text-[0.65rem] font-semibold opacity-70">Enveloppe</p><p className="dgf-num font-serif text-2xl font-bold"><CountUp value={moneyShort(z.envelope)} /></p></div>
                    </div>
                    <div className="rounded-full bg-white/70 p-1"><Ring value={z.rate} color="#27865B" /></div>
                </div>
            </section>
            {z.projects.length > 0 && (
                <section className="rounded-3xl bg-[#FAF6F0] p-5 ring-1 ring-[#EFE6DA]">
                    <h3 className="text-sm font-bold">Répartition par secteur</h3>
                    <div className="mt-2 flex h-3 overflow-hidden rounded-full">
                        {sectors.map(([s, v], i) => <span key={s} title={`${s} : ${moneyShort(v)} FCFA`} style={{ flex: v, background: SECTOR[i % SECTOR.length] }} />)}
                    </div>
                    <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-dgf-muted">
                        {sectors.map(([s, v], i) => <li key={s} className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: SECTOR[i % SECTOR.length] }} />{s} · {moneyShort(v)}</li>)}
                    </ul>
                    {donors.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                            {donors.map((d) => <span key={d} className="rounded-full bg-white px-2.5 py-1 text-[0.68rem] font-semibold ring-1 ring-[#EFEEEA]">{clean(d)}</span>)}
                        </div>
                    )}
                </section>
            )}
            <section className="rounded-3xl bg-[#FAF6F0] p-5 ring-1 ring-[#EFE6DA]">
                <h3 className="mb-2 text-sm font-bold">Projets de la région</h3>
                {z.projects.length === 0 ? (
                    <p className="text-sm text-dgf-muted">Aucun projet ne correspond aux filtres dans cette région.</p>
                ) : (
                    <ul className="grid max-h-[26rem] gap-2 overflow-y-auto pr-1">
                        {z.projects.map((p) => {
                            const rate = p.envelope ? (p.disbursed / p.envelope) * 100 : 0;
                            return (
                                <li key={p.id}>
                                    <Link href={`/projets/${p.id}`} className="block rounded-2xl bg-white p-3 ring-1 ring-[#EFEEEA] transition hover:-translate-y-0.5 hover:ring-[#E98735]">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#9C5118]"><i className="size-2.5 rounded-full" style={{ background: DOT[p.status] }} />{p.code}</span>
                                            <StatusPill status={p.status} />
                                        </div>
                                        <p className="mt-1 text-sm font-semibold break-words">{clean(p.title)}</p>
                                        <p className="mt-0.5 text-xs break-words text-dgf-muted">{clean(p.sector)} · {moneyShort(p.envelope)} FCFA</p>
                                        <span className="mt-2 flex items-center gap-2 text-[0.68rem] text-dgf-muted">
                                            <span className="h-1.5 flex-1 rounded-full bg-[#F1EFEA]"><span className="block h-full rounded-full bg-[#27865B]" style={{ width: `${Math.min(rate, 100)}%` }} /></span>
                                            {pct(rate)}
                                        </span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </div>
    );
}

/** viewBox state that eases toward a target (fly-to), plus an immediate setter for dragging. */
function useAnimatedView(initial: View): [View, View, (v: View) => void, (v: View) => void] {
    const [view, setView] = useState(initial);
    const [target, setTargetState] = useState(initial);
    const current = useRef(initial);
    current.current = view;
    useEffect(() => {
        const from = current.current;
        if (from.x === target.x && from.y === target.y && from.w === target.w) return;
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return setView(target);
        let frame = 0;
        const start = performance.now();
        const step = (now: number) => {
            const k = Math.min((now - start) / 550, 1);
            const e = 1 - Math.pow(1 - k, 3);
            setView({ x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e });
            if (k < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [target]);
    const setNow = (v: View) => {
        setView(v);
        setTargetState(v);
    };
    return [view, target, setTargetState, setNow];
}
