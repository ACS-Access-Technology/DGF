import { BFA, CIV, GHA, GIN, LBR, MLI } from '@/components/dgf/geo-ci';
import { Btn, SelectInput, StatTile } from '@/components/dgf/form';
import { DemoNotice, Empty, PageHead, Section, StatusPill } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { LIFECYCLE, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { Briefcase, Download, Map as MapIcon, MapPin, Minus, Plus, RotateCcw, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';

type Zone = { id: number; code: string; label: string; level: string; lat: number; lng: number };
type Project = { id: number; code: string; title: string; status: string; sector: string | null; ministry: string | null; programme: string | null; donors: string[]; zones: number[]; startYear: number | null; envelope: number; disbursed: number };
type Props = { zones: Zone[]; projects: Project[] };

// Same projection as geo-ci.ts (equirectangular, 118 units per degree, cos 7.5°N).
const project = (lng: number, lat: number): [number, number] => [720 + (lng + 8.61) * 118 * Math.cos((7.5 * Math.PI) / 180), 60 + (10.74 - lat) * 118];
const FULL = { x: 690, y: 30, w: 790, h: 820 };
type Filters = { sector: string; ministry: string; donor: string; status: string; programme: string; year: string };
const EMPTY: Filters = { sector: '', ministry: '', donor: '', status: '', programme: '', year: '' };

export default function Cartography({ zones, projects }: Props) {
    const [f, setF] = useState<Filters>(EMPTY);
    const [view, setView] = useState(FULL);
    const [selected, setSelected] = useState<number | null>(null);

    const options = useMemo(() => {
        const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'fr'));
        return {
            sector: uniq(projects.map((p) => p.sector)),
            ministry: uniq(projects.map((p) => p.ministry)),
            donor: uniq(projects.flatMap((p) => p.donors)),
            programme: uniq(projects.map((p) => p.programme)),
            year: uniq(projects.map((p) => (p.startYear ? String(p.startYear) : null))),
        };
    }, [projects]);

    const shown = projects.filter(
        (p) =>
            (!f.sector || p.sector === f.sector) &&
            (!f.ministry || p.ministry === f.ministry) &&
            (!f.donor || p.donors.includes(f.donor)) &&
            (!f.status || p.status === f.status) &&
            (!f.programme || p.programme === f.programme) &&
            (!f.year || String(p.startYear) === f.year),
    );
    // A multi-region project counts in each of its regions (amounts are not additive across regions).
    const byZone = zones.map((z) => {
        const ps = shown.filter((p) => p.zones.includes(z.id));
        return { ...z, projects: ps, envelope: ps.reduce((a, p) => a + p.envelope, 0), disbursed: ps.reduce((a, p) => a + p.disbursed, 0) };
    });
    const max = Math.max(...byZone.map((z) => z.envelope), 1);
    const current = byZone.find((z) => z.id === selected) ?? null;
    const totalEnvelope = shown.reduce((a, p) => a + p.envelope, 0);

    const zoom = (factor: number) =>
        setView((v) => {
            const w = Math.min(FULL.w, Math.max(200, v.w * factor));
            const h = (w / FULL.w) * FULL.h;
            const cx = current ? project(current.lng, current.lat)[0] : v.x + v.w / 2;
            const cy = current ? project(current.lng, current.lat)[1] : v.y + v.h / 2;
            return { x: cx - w / 2, y: cy - h / 2, w, h };
        });

    const exportCsv = () => {
        const rows = [['Région', 'Projets', 'Enveloppe FCFA', 'Décaissé FCFA', 'Latitude', 'Longitude'], ...byZone.map((z) => [z.label, z.projects.length, Math.round(z.envelope), Math.round(z.disbursed), z.lat, z.lng])];
        const blob = new Blob(['﻿' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'cartographie-regions.csv' });
        a.click();
        URL.revokeObjectURL(a.href);
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Cartographie', href: '/cartographie' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={MapIcon}
                    eyebrow="Module 10 · Cartographie interactive"
                    title="Répartition territoriale des investissements"
                    meta="Projets de votre périmètre par région d’intervention, filtrables ; cercles proportionnels à l’enveloppe."
                    actions={
                        <>
                            <Btn variant="secondary" icon={Download} onClick={exportCsv}>
                                Données (CSV)
                            </Btn>
                            <Btn variant="secondary" onClick={() => window.print()}>
                                Imprimer la carte
                            </Btn>
                        </>
                    }
                />
                <DemoNotice />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatTile icon={Briefcase} label="Projets affichés" value={`${shown.length} / ${projects.length}`} note="selon les filtres" />
                    <StatTile icon={Wallet} label="Enveloppe affichée" value={moneyShort(totalEnvelope)} note="contre-valeur FCFA" tone="ink" />
                    <StatTile icon={MapPin} label="Régions couvertes" value={byZone.filter((z) => z.projects.length).length} note={`sur ${zones.length} régions référencées`} tone="green" />
                </div>

                <div className="dgf-panel grid gap-3 p-4 sm:grid-cols-3 xl:grid-cols-6">
                    {(
                        [
                            ['sector', 'Secteur', options.sector],
                            ['ministry', 'Ministère', options.ministry],
                            ['donor', 'Bailleur', options.donor],
                            ['programme', 'Programme', options.programme],
                            ['year', 'Année de démarrage', options.year],
                        ] as const
                    ).map(([key, label, opts]) => (
                        <label key={key} className="grid min-w-0 gap-1 text-[0.72rem] font-semibold text-dgf-muted">
                            {label}
                            <SelectInput value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} className="h-9 min-w-0 text-xs">
                                <option value="">Tous</option>
                                {opts.map((o) => (
                                    <option key={o} value={o}>
                                        {o}
                                    </option>
                                ))}
                            </SelectInput>
                        </label>
                    ))}
                    <label className="grid min-w-0 gap-1 text-[0.72rem] font-semibold text-dgf-muted">
                        Statut
                        <SelectInput value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className="h-9 min-w-0 text-xs">
                            <option value="">Tous</option>
                            {LIFECYCLE.map((s) => (
                                <option key={s.key} value={s.key}>
                                    {s.label}
                                </option>
                            ))}
                        </SelectInput>
                    </label>
                </div>

                <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                    <Section title="Carte" aside="niveau : région · cliquez une région">
                        <div className="relative">
                            <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} className="h-auto max-h-[70vh] w-full rounded-xl bg-[#EEF4F7]" role="img" aria-label="Carte de la Côte d’Ivoire, enveloppes par région">
                                <g fill="#F4F2EE" stroke="#D6D3CC" strokeWidth="1.2">
                                    {[GIN, LBR, MLI, BFA, GHA].map((d, i) => (
                                        <path key={i} d={d} />
                                    ))}
                                </g>
                                <path d={CIV} fill="#FFFAF5" stroke="#E98735" strokeWidth="2" strokeLinejoin="round" />
                                {byZone.map((z) => {
                                    const [x, y] = project(z.lng, z.lat);
                                    const r = z.projects.length ? 10 + Math.sqrt(z.envelope / max) * 42 : 5;
                                    const active = z.id === selected;
                                    return (
                                        <g key={z.id} role="button" tabIndex={0} aria-label={`${z.label} : ${z.projects.length} projet(s), ${moneyShort(z.envelope)} FCFA`} onClick={() => setSelected(z.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSelected(z.id)} className="cursor-pointer outline-none">
                                            <circle cx={x} cy={y} r={r} fill={z.projects.length ? '#E98735' : '#D6D3CC'} fillOpacity={active ? 0.75 : 0.45} stroke={active ? '#273142' : '#C9681E'} strokeWidth={active ? 2.5 : 1.2} />
                                            {z.envelope > 0 && <circle cx={x} cy={y} r={r * Math.sqrt(z.disbursed / z.envelope)} fill="#27865B" fillOpacity="0.55" />}
                                            <text x={x} y={y - r - 6} textAnchor="middle" fontSize="15" fontWeight="600" fill="#273142" stroke="#FFFFFF" strokeWidth="4" paintOrder="stroke">
                                                {z.label}
                                            </text>
                                        </g>
                                    );
                                })}
                            </svg>
                            <div className="absolute top-3 right-3 flex flex-col gap-1">
                                <Btn variant="secondary" className="h-9 w-9 px-0" aria-label="Zoomer" onClick={() => zoom(0.7)}>
                                    <Plus className="size-4" />
                                </Btn>
                                <Btn variant="secondary" className="h-9 w-9 px-0" aria-label="Dézoomer" onClick={() => zoom(1.4)}>
                                    <Minus className="size-4" />
                                </Btn>
                                <Btn variant="secondary" className="h-9 w-9 px-0" aria-label="Vue d’ensemble" onClick={() => setView(FULL)}>
                                    <RotateCcw className="size-4" />
                                </Btn>
                            </div>
                        </div>
                        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-dgf-muted">
                            <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-[#E98735]/50 ring-1 ring-[#C9681E]" /> Enveloppe (surface proportionnelle)</li>
                            <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-[#27865B]/60" /> Part décaissée</li>
                            <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-[#D6D3CC]" /> Aucun projet filtré</li>
                            <li>Contours : Natural Earth (domaine public). Positions : chefs-lieux de région.</li>
                        </ul>
                    </Section>

                    <Section title={current ? current.label : 'Détail de la zone'} aside={current ? `${current.level} · ${current.projects.length} projet(s)` : undefined}>
                        {!current ? (
                            <Empty>Sélectionnez une région sur la carte ou dans la liste ci-dessous.</Empty>
                        ) : (
                            <div className="grid gap-3">
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="rounded-xl bg-[#FAF9F6] p-3">
                                        <p className="text-[0.68rem] font-semibold text-dgf-muted uppercase">Enveloppe</p>
                                        <p className="dgf-num font-serif text-xl font-bold">{moneyShort(current.envelope)}</p>
                                    </div>
                                    <div className="rounded-xl bg-[#FAF9F6] p-3">
                                        <p className="text-[0.68rem] font-semibold text-dgf-muted uppercase">Décaissé</p>
                                        <p className="dgf-num font-serif text-xl font-bold">{current.envelope ? pct((current.disbursed / current.envelope) * 100) : '—'}</p>
                                    </div>
                                </div>
                                {current.projects.length === 0 ? (
                                    <Empty>Aucun projet ne correspond aux filtres dans cette région.</Empty>
                                ) : (
                                    <ul className="grid gap-2">
                                        {current.projects.map((p) => (
                                            <li key={p.id}>
                                                <Link href={`/projets/${p.id}`} className="block rounded-xl border border-[#E8E7E3] p-3 hover:border-[#E98735]">
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <span className="font-mono text-xs text-dgf-muted">{p.code}</span>
                                                        <StatusPill status={p.status} />
                                                    </div>
                                                    <p className="mt-1 text-sm font-semibold break-words">{p.title}</p>
                                                    <p className="mt-0.5 text-xs break-words text-dgf-muted">
                                                        {p.sector ?? '—'} · {p.donors.join(', ') || '—'} · {moneyShort(p.envelope)} FCFA
                                                    </p>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}
                    </Section>
                </div>

                <Section title="Régions" aside="vue tabulaire de la carte (accessibilité)">
                    <div className="-mx-5 -my-5 overflow-x-auto">
                        <table className="w-full min-w-[560px] text-sm">
                            <thead>
                                <tr className="border-b border-[#E8E7E3] bg-[#FAF9F6] text-left text-[0.68rem] tracking-wide text-dgf-muted uppercase">
                                    <th className="px-5 py-2.5">Région</th>
                                    <th className="px-3 py-2.5 text-right">Projets</th>
                                    <th className="px-3 py-2.5 text-right">Enveloppe</th>
                                    <th className="px-5 py-2.5 text-right">Décaissé</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1EFEA]">
                                {[...byZone].sort((a, b) => b.envelope - a.envelope).map((z) => (
                                    <tr key={z.id} onClick={() => setSelected(z.id)} className={cn('cursor-pointer hover:bg-dgf-orange-wash', z.id === selected && 'bg-dgf-orange-soft')}>
                                        <td className="px-5 py-2 font-medium">{z.label}</td>
                                        <td className="dgf-num px-3 py-2 text-right">{z.projects.length}</td>
                                        <td className="dgf-num px-3 py-2 text-right">{moneyShort(z.envelope)}</td>
                                        <td className="dgf-num px-5 py-2 text-right">{z.envelope ? pct((z.disbursed / z.envelope) * 100) : '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Section>
            </div>
        </AppLayout>
    );
}
