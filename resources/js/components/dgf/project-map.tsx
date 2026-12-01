import { moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef, useState } from 'react';

/*
 * Map of the static mock-up (docs/maquette-statique/maquette/carte/carte.js), ported to the platform: administrative
 * boundaries (geoBoundaries, CC BY) at three levels, zones coloured by a chosen measure, projects as points coloured by
 * state, filters by state and donor, an optional background (none works offline) and the figures of each zone.
 */

export type MapProject = { id: number; code: string; title: string; status: string; sector: string | null; donors: string[]; zones: number[]; envelope: number; disbursed: number; state: string };
export type MapZone = { id: number; label: string; lat: number; lng: number };

type Level = 'districts' | 'regions' | 'sous-prefectures';
type Measure = 'aucun' | 'nombre' | 'montant' | 'taux' | 'retard';
type Tone = 'vert' | 'orange' | 'rouge';
type Feature = { type: 'Feature'; properties: { nom: string }; geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] } };

const LEVELS: Record<Level, string> = { districts: 'Districts', regions: 'Régions', 'sous-prefectures': 'Sous-préfectures' };
const MEASURES: Record<Measure, string> = { aucun: 'Rien, limites seules', nombre: 'Nombre de projets', montant: 'Montant des projets', taux: 'Taux de décaissement', retard: 'Projets en retard' };
const TONES: Record<Tone, { label: string; color: string }> = {
    vert: { label: 'Dans les délais', color: '#27865B' },
    orange: { label: 'En retard ou à surveiller', color: '#E98735' },
    rouge: { label: 'Retard critique', color: '#D92D20' },
};
const FONDS = {
    aucun: { label: 'Sans fond', note: 'Limites administratives et projets seuls. Fonctionne sans connexion.', url: null, max: 17, mention: '' },
    osm: { label: 'OpenStreetMap', note: 'Plan : routes, villes, cours d’eau. Demande une connexion.', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', max: 19, mention: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' },
    topo: { label: 'OpenTopoMap', note: 'Relief et courbes de niveau. Demande une connexion.', url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', max: 17, mention: 'Données : &copy; OpenStreetMap contributors, SRTM. Style : &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' },
} as const;
const GREENS = ['#EAF5EE', '#BFE0CC', '#86C5A2', '#3F9D70', '#1F6E4A'];
const ORANGES = ['#FFF1E5', '#F9D2AE', '#F3B27A', '#E98735', '#C2560F'];

const toneOf = (state: string): Tone => (state === 'critique' ? 'rouge' : state === 'delais' ? 'vert' : 'orange');
const short = (name: string) => name.replace(/^District Autonome D[e']\s*/i, '');

/** Ray casting on the outer rings: is the point [lng, lat] inside the polygon or multipolygon? */
function inside(point: [number, number], f: Feature): boolean {
    const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
    return polys.some((rings) => {
        const ring = rings[0];
        let hit = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [xi, yi] = ring[i];
            const [xj, yj] = ring[j];
            if (yi > point[1] !== yj > point[1] && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi) hit = !hit;
        }
        return hit;
    });
}

const cache: Partial<Record<Level, Feature[]>> = {};

export function ProjectMap({ projects, zones }: { projects: MapProject[]; zones: MapZone[] }) {
    const box = useRef<HTMLDivElement>(null);
    const map = useRef<L.Map | null>(null);
    const layers = useRef<{ zones?: L.GeoJSON; points?: L.LayerGroup; fond?: L.TileLayer }>({});
    const [level, setLevel] = useState<Level>('regions');
    const [measure, setMeasure] = useState<Measure>('nombre');
    const [tones, setTones] = useState<Record<Tone, boolean>>({ vert: true, orange: true, rouge: true });
    const [donor, setDonor] = useState('');
    // owner request of 01/12/2026: OpenStreetMap is the default background; « Sans fond » stays available offline
    const [fond, setFond] = useState<keyof typeof FONDS>('osm');
    const [features, setFeatures] = useState<Feature[]>([]);
    const [selected, setSelected] = useState<string | null>(null);

    const donors = useMemo(() => [...new Set(projects.flatMap((p) => p.donors))].sort(), [projects]);
    const byId = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);
    // one point per place of intervention of a visible project
    const points = useMemo(
        () =>
            projects
                .filter((p) => tones[toneOf(p.state)] && (!donor || p.donors.includes(donor)))
                .flatMap((p) => p.zones.map((id) => byId.get(id)).filter((z): z is MapZone => !!z).map((z) => ({ project: p, zone: z }))),
        [projects, tones, donor, byId],
    );
    // projects of each zone of the level (a project counts once per zone)
    const groups = useMemo(() => {
        const out = new Map<string, MapProject[]>();
        for (const f of features) {
            const inZone = new Map<number, MapProject>();
            for (const pt of points) if (inside([pt.zone.lng, pt.zone.lat], f)) inZone.set(pt.project.id, pt.project);
            if (inZone.size) out.set(f.properties.nom, [...inZone.values()]);
        }
        return out;
    }, [features, points]);

    const value = (list: MapProject[] | undefined): number | null => {
        if (!list?.length) return null;
        const env = list.reduce((t, p) => t + p.envelope, 0);
        return {
            aucun: null,
            nombre: list.length,
            montant: env,
            taux: env ? (list.reduce((t, p) => t + p.disbursed, 0) / env) * 100 : 0,
            retard: list.filter((p) => toneOf(p.state) !== 'vert').length,
        }[measure];
    };

    // map once
    useEffect(() => {
        if (!box.current || map.current) return;
        const m = L.map(box.current, { zoomControl: false, zoomSnap: 0.25, maxZoom: 17, attributionControl: true }).setView([7.6, -5.55], 6.5);
        m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
        m.attributionControl.addAttribution('Limites : <a href="https://www.geoboundaries.org">geoBoundaries</a> (CC BY)');
        L.control.zoom({ position: 'bottomright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(m);
        m.createPane('points').style.zIndex = '450';
        map.current = m;
        return () => {
            m.remove();
            map.current = null;
        };
    }, []);

    // boundaries of the level, fetched once each
    useEffect(() => {
        let live = true;
        const done = (list: Feature[]) => live && setFeatures(list);
        if (cache[level]) done(cache[level]!);
        else
            fetch(`/geo/${level}.geojson`)
                .then((r) => r.json())
                .then((g) => {
                    cache[level] = g.features;
                    done(g.features);
                });
        setSelected(null);
        return () => {
            live = false;
        };
    }, [level]);

    // background
    useEffect(() => {
        const m = map.current;
        if (!m) return;
        layers.current.fond?.remove();
        const f = FONDS[fond];
        layers.current.fond = f.url ? L.tileLayer(f.url, { maxZoom: 17, maxNativeZoom: f.max, attribution: f.mention }).addTo(m) : undefined;
    }, [fond]);

    // zones, coloured by the measure in five classes
    useEffect(() => {
        const m = map.current;
        if (!m || !features.length) return;
        const values = [...groups.values()].map((l) => value(l)).filter((v): v is number => v !== null);
        const max = Math.max(...values, 0);
        const ramp = measure === 'retard' ? ORANGES : GREENS;
        const colour = (v: number | null) => (v === null || measure === 'aucun' || !max ? (fond === 'aucun' ? '#F7F8F7' : 'transparent') : ramp[Math.min(4, Math.floor((v / max) * 4.999))]);
        layers.current.zones?.remove();
        layers.current.zones = L.geoJSON({ type: 'FeatureCollection', features } as unknown as GeoJSON.FeatureCollection, {
            style: (f) => {
                const name = (f?.properties as { nom: string }).nom;
                return { color: name === selected ? '#273142' : '#9AA39E', weight: name === selected ? 2.5 : 0.8, fillColor: colour(value(groups.get(name))), fillOpacity: fond === 'aucun' ? 0.9 : 0.55 };
            },
            onEachFeature: (f, layer) => {
                const name = (f.properties as { nom: string }).nom;
                const list = groups.get(name);
                layer.bindTooltip(`<b>${short(name)}</b><br>${list?.length ?? 0} projet(s)`, { sticky: true });
                layer.on('click', () => setSelected(name));
            },
        }).addTo(m);
        layers.current.zones.bringToBack();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [features, groups, measure, fond, selected]);

    // project points, coloured by state
    useEffect(() => {
        const m = map.current;
        if (!m) return;
        layers.current.points?.remove();
        const group = L.layerGroup();
        for (const { project: p, zone } of points) {
            const tone = TONES[toneOf(p.state)];
            const marker = L.circleMarker([zone.lat, zone.lng], { pane: 'points', radius: 7, color: '#ffffff', weight: 2, fillColor: tone.color, fillOpacity: 1 });
            const card = document.createElement('div');
            const title = document.createElement('a');
            title.href = `/projets/${p.id}`;
            title.textContent = p.title;
            title.style.fontWeight = '700';
            const meta = document.createElement('div');
            meta.textContent = `${p.code} · ${zone.label} · ${tone.label}`;
            const money = document.createElement('div');
            money.textContent = `${moneyShort(p.envelope)} FCFA · ${pct(p.envelope ? (p.disbursed / p.envelope) * 100 : 0, 0)} décaissés`;
            card.append(title, meta, money);
            marker.bindPopup(card);
            group.addLayer(marker);
        }
        layers.current.points = group.addTo(m);
    }, [points]);

    const rows = [...groups.entries()]
        .map(([name, list]) => {
            const env = list.reduce((t, p) => t + p.envelope, 0);
            return { name, count: list.length, env, rate: env ? (list.reduce((t, p) => t + p.disbursed, 0) / env) * 100 : 0, late: list.filter((p) => toneOf(p.state) !== 'vert').length, list };
        })
        .sort((a, b) => b.env - a.env);
    const chosen = rows.find((r) => r.name === selected);

    const zoomTo = (name: string) => {
        setSelected(name);
        const f = features.find((x) => x.properties.nom === name);
        if (f && map.current) map.current.fitBounds(L.geoJSON(f as unknown as GeoJSON.Feature).getBounds(), { padding: [30, 30], maxZoom: 10 });
    };

    return (
        <div className="grid gap-4 xl:grid-cols-[17rem_minmax(0,1fr)_22rem]">
            <aside className="dgf-panel grid content-start gap-5 p-5 text-sm">
                <fieldset className="grid gap-1.5">
                    <legend className="text-dgf-ink mb-1.5 font-bold">Découpage administratif</legend>
                    {(Object.keys(LEVELS) as Level[]).map((k) => (
                        <label key={k} className="flex items-center gap-2">
                            <input type="radio" name="niveau" className="accent-[#27865B]" checked={level === k} onChange={() => setLevel(k)} /> {LEVELS[k]}
                        </label>
                    ))}
                </fieldset>
                <fieldset className="grid gap-1.5">
                    <legend className="text-dgf-ink mb-1.5 font-bold">Colorer les zones selon</legend>
                    {(Object.keys(MEASURES) as Measure[]).map((k) => (
                        <label key={k} className="flex items-center gap-2">
                            <input type="radio" name="mesure" className="accent-[#27865B]" checked={measure === k} onChange={() => setMeasure(k)} /> {MEASURES[k]}
                        </label>
                    ))}
                </fieldset>
                <fieldset className="grid gap-1.5">
                    <legend className="text-dgf-ink mb-1.5 font-bold">Projets à afficher</legend>
                    {(Object.keys(TONES) as Tone[]).map((k) => (
                        <label key={k} className="flex items-center gap-2">
                            <input type="checkbox" className="accent-[#27865B]" checked={tones[k]} onChange={(e) => setTones({ ...tones, [k]: e.target.checked })} />
                            <span aria-hidden className="size-3 rounded-full ring-2 ring-white" style={{ background: TONES[k].color }} /> {TONES[k].label}
                        </label>
                    ))}
                </fieldset>
                <label className="grid gap-1.5">
                    <span className="text-dgf-ink font-bold">Bailleur</span>
                    <select value={donor} onChange={(e) => setDonor(e.target.value)} className="rounded-[5px] border border-[#DFE2E7] bg-white px-2.5 py-2 dark:border-white/10 dark:bg-white/5">
                        <option value="">Tous les bailleurs</option>
                        {donors.map((d) => (
                            <option key={d}>{d}</option>
                        ))}
                    </select>
                </label>
                <fieldset className="grid gap-1.5">
                    <legend className="text-dgf-ink mb-1.5 font-bold">Fond de carte</legend>
                    {(Object.keys(FONDS) as (keyof typeof FONDS)[]).map((k) => (
                        <label key={k} className="flex items-start gap-2">
                            <input type="radio" name="fond" className="mt-1 accent-[#27865B]" checked={fond === k} onChange={() => setFond(k)} />
                            <span>
                                {FONDS[k].label}
                                <small className="text-dgf-muted block text-xs">{FONDS[k].note}</small>
                            </span>
                        </label>
                    ))}
                </fieldset>
            </aside>

            <div className="dgf-panel relative min-h-[620px] overflow-hidden p-0">
                <div ref={box} className="absolute inset-0 bg-[#F3F5F3] dark:bg-[#1d1915]" aria-label="Carte des projets" role="region" />
            </div>

            <aside className="dgf-panel flex max-h-[620px] flex-col overflow-hidden">
                <header className="border-b border-[#EFEEEA] px-5 py-4 dark:border-white/10">
                    <h2 className="dgf-eyebrow">{chosen ? short(chosen.name) : 'Détail par zone'}</h2>
                    <p className="text-dgf-muted mt-1 text-xs">{chosen ? `${chosen.count} projet(s) · ${moneyShort(chosen.env)} FCFA` : `${rows.length} ${LEVELS[level].toLowerCase()} avec au moins un projet`}</p>
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto">
                    {chosen ? (
                        <ul className="divide-y divide-[#EFEEEA] dark:divide-white/10">
                            {chosen.list.map((p) => (
                                <li key={p.id} className="px-5 py-3 text-sm">
                                    <a href={`/projets/${p.id}`} className="text-dgf-ink font-bold hover:text-[#9C5118]">
                                        {p.title}
                                    </a>
                                    <span className="text-dgf-muted block text-xs">
                                        {p.code} · {p.donors.join(', ') || 'bailleur non renseigné'}
                                    </span>
                                    <span className="mt-1 flex items-center gap-2 text-xs">
                                        <span aria-hidden className="size-2.5 rounded-full" style={{ background: TONES[toneOf(p.state)].color }} />
                                        {TONES[toneOf(p.state)].label} · {pct(p.envelope ? (p.disbursed / p.envelope) * 100 : 0, 0)} décaissés
                                    </span>
                                </li>
                            ))}
                            <li className="px-5 py-3">
                                <button type="button" onClick={() => setSelected(null)} className="dgf-link text-xs">
                                    Revenir au détail par zone
                                </button>
                            </li>
                        </ul>
                    ) : (
                        <table className="w-full text-xs">
                            <thead className="text-dgf-muted sticky top-0 bg-white text-left dark:bg-[#1d1915]">
                                <tr>
                                    <th className="px-5 py-2 font-semibold">Zone</th>
                                    <th className="px-2 py-2 text-right font-semibold">Projets</th>
                                    <th className="px-2 py-2 text-right font-semibold">Montant</th>
                                    <th className="px-2 py-2 text-right font-semibold">Décaissé</th>
                                    <th className="px-5 py-2 text-right font-semibold">En retard</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EFEEEA] dark:divide-white/10">
                                {rows.map((r) => (
                                    <tr key={r.name} className="cursor-pointer hover:bg-[#F3F5F3] dark:hover:bg-white/5" onClick={() => zoomTo(r.name)}>
                                        <td className="text-dgf-ink px-5 py-2 font-semibold">{short(r.name)}</td>
                                        <td className="dgf-num px-2 py-2 text-right">{r.count}</td>
                                        <td className="dgf-num px-2 py-2 text-right">{moneyShort(r.env)}</td>
                                        <td className="dgf-num px-2 py-2 text-right">{pct(r.rate, 0)}</td>
                                        <td className={cn('dgf-num px-5 py-2 text-right', r.late && 'font-bold text-[#C2560F]')}>{r.late}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
                <footer className="text-dgf-muted border-t border-[#EFEEEA] px-5 py-3 text-[0.7rem] dark:border-white/10">
                    Points placés sur les régions d’intervention (coordonnées indicatives, pas un relevé officiel). Limites administratives : geoBoundaries.
                </footer>
            </aside>
        </div>
    );
}
