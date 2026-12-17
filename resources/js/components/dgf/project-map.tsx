import { moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ChevronLeft, Layers, Maximize2, Printer, Table2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

/*
 * Map of the static mock-up (docs/maquette-statique/maquette/carte/carte.js), ported to the platform: administrative
 * boundaries (geoBoundaries, CC BY) at three levels, zones coloured by a chosen measure, projects as points coloured by
 * state, filters by state and donor, an optional background (none works offline) and the figures of each zone.
 */

export type MapProject = { id: number; code: string; title: string; status: string; sector: string | null; donors: string[]; continents: string[]; zones: number[]; envelope: number; disbursed: number; state: string };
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
/** Five classes of the static mock-up (carte.css --cl-1 to --cl-5), light to dark. */
const PLAIN = ['#feedde', '#fdbe85', '#fd8d3c', '#e6550d', '#a63603'];
const EMPTY = '#fdfdfd';
const STROKE = '#6f7873';
const LEVEL_ONE: Record<Level, string> = { districts: 'district', regions: 'région', 'sous-prefectures': 'sous-préfecture' };
const CONTINENTS = ['Afrique', 'Europe', 'Asie', 'Amériques'];

const toneOf = (state: string): Tone => (state === 'critique' ? 'rouge' : state === 'delais' ? 'vert' : 'orange');
/** geoBoundaries stores the names without accents. The screen shows the official spelling. */
const NAMES: Record<string, string> = {
    Bagoue: 'Bagoué',
    Belier: 'Bélier',
    Bere: 'Béré',
    "District Autonome D'Abidjan": 'Abidjan',
    'District Autonome De Yamoussoukro': 'Yamoussoukro',
    Gbeke: 'Gbêkê',
    Gbokle: 'Gbôklé',
    Goh: 'Gôh',
    'Grands Ponts': 'Grands-Ponts',
    Guemon: 'Guémon',
    'Indenie-Djuablin': 'Indénié-Djuablin',
    'Loh-Djiboua': 'Lôh-Djiboua',
    Marahoue: 'Marahoué',
    Me: 'Mé',
    'San Pedro': 'San-Pédro',
    'Sud-Comoe': 'Sud-Comoé',
};
const short = (name: string) => NAMES[name] ?? name;

/** Same brackets as the mock-up: up to five classes, each labelled from its lowest value to its highest. */
function classesOf(values: number[]) {
    const sorted = values.filter((v) => v > 0).sort((a, b) => a - b);
    const unique = sorted.filter((v, i) => i === 0 || v !== sorted[i - 1]);
    const thresholds: number[] = [];
    const rank = (v: number) => {
        if (unique.length <= 5) {
            const position = unique.indexOf(v);
            if (unique.length <= 1) return 3;
            return 1 + Math.round((position * 4) / (unique.length - 1));
        }
        return 1 + thresholds.filter((s) => s <= v).length;
    };
    if (unique.length > 5) {
        for (let i = 1; i < 5; i += 1) {
            const edge = sorted[Math.floor((i * sorted.length) / 5)];
            if (!thresholds.includes(edge)) thresholds.push(edge);
        }
    }
    const bounds: Record<number, { mini: number; maxi: number }> = {};
    for (const v of sorted) {
        const r = rank(v);
        if (!bounds[r]) bounds[r] = { mini: v, maxi: v };
        bounds[r].maxi = v;
    }
    return { rank: (v: number) => (v > 0 ? rank(v) : 0), bounds };
}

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
    const [portfolio, setPortfolio] = useState('');
    const [donor, setDonor] = useState('');
    // owner request of 01/12/2026: OpenStreetMap is the default background; « Sans fond » stays available offline
    const [fond, setFond] = useState<keyof typeof FONDS>('osm');
    const [features, setFeatures] = useState<Feature[]>([]);
    const [selected, setSelected] = useState<string | null>(null);
    const [folded, setFolded] = useState(false);
    const [tool, setTool] = useState<'fonds' | 'tableau' | null>(null);
    const [full, setFull] = useState(false);
    const [hover, setHover] = useState<
        | { kind: 'zone'; name: string; count: number; env: number; rate: number; late: number }
        | { kind: 'project'; title: string; code: string; place: string; tone: string; amount: string; rate: string }
        | null
    >(null);
    const stage = useRef<HTMLDivElement>(null);
    const hoverTo = useRef(setHover);
    hoverTo.current = setHover;

    const portfolios = CONTINENTS.filter((c) => projects.some((p) => p.continents.includes(c)));
    const donors = useMemo(
        () => [...new Set(projects.filter((p) => !portfolio || p.continents.includes(portfolio)).flatMap((p) => p.donors))].sort((a, b) => a.localeCompare(b, 'fr')),
        [projects, portfolio],
    );
    useEffect(() => {
        if (donor && !donors.includes(donor)) setDonor('');
    }, [donor, donors]);
    const byId = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);
    const visible = useMemo(
        () => projects.filter((p) => tones[toneOf(p.state)] && (!portfolio || p.continents.includes(portfolio)) && (!donor || p.donors.includes(donor))),
        [projects, tones, portfolio, donor],
    );
    // one point per project, on its first located zone: the regional counts then add up to the number of projects
    const points = useMemo(
        () =>
            visible
                .map((p) => {
                    const zone = p.zones.map((id) => byId.get(id)).find((z): z is MapZone => !!z);
                    return zone ? { project: p, zone } : null;
                })
                .filter((row): row is { project: MapProject; zone: MapZone } => !!row),
        [visible, byId],
    );
    const unlocated = visible.length - points.length;
    const shownAmount = visible.reduce((t, p) => t + p.envelope, 0);
    // each project belongs to the single area that contains its point
    const groups = useMemo(() => {
        const out = new Map<string, MapProject[]>();
        for (const f of features) {
            const inZone = new Map<number, MapProject>();
            for (const pt of points) if (inside([pt.zone.lng, pt.zone.lat], f)) inZone.set(pt.project.id, pt.project);
            if (inZone.size) out.set(f.properties.nom, [...inZone.values()]);
        }
        return out;
    }, [features, points]);
    const counted = [...groups.values()].reduce((total, list) => total + list.length, 0);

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
        m.attributionControl.setPosition('bottomleft');
        m.attributionControl.addAttribution('Limites : <a href="https://www.geoboundaries.org">geoBoundaries</a> (CC BY)');
        L.control.zoom({ position: 'bottomright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(m);
        m.createPane('points').style.zIndex = '450';
        const fit = () => m.invalidateSize();
        requestAnimationFrame(fit);
        const watch = new ResizeObserver(fit);
        watch.observe(box.current);
        map.current = m;
        const onFull = () => setFull(document.fullscreenElement === stage.current);
        document.addEventListener('fullscreenchange', onFull);
        return () => {
            document.removeEventListener('fullscreenchange', onFull);
            watch.disconnect();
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

    // zones, coloured in the five quantile classes of the mock-up (carte.js classer)
    useEffect(() => {
        const m = map.current;
        if (!m || !features.length) return;
        const values = [...groups.values()].map((l) => value(l)).filter((v): v is number => v !== null);
        const classes = measure === 'aucun' ? null : classesOf(values);
        const paint = (v: number | null) => {
            const rank = classes && v !== null && v > 0 ? classes.rank(v) : 0;
            const plain = fond === 'aucun';
            if (!rank) return { fillColor: EMPTY, fillOpacity: plain ? 1 : 0.3 };
            return { fillColor: PLAIN[rank - 1], fillOpacity: plain ? 1 : 0.75 };
        };
        layers.current.zones?.remove();
        layers.current.zones = L.geoJSON({ type: 'FeatureCollection', features } as unknown as GeoJSON.FeatureCollection, {
            style: (f) => {
                const name = (f?.properties as { nom: string }).nom;
                const fill = paint(value(groups.get(name)));
                return { color: name === selected ? '#27865B' : STROKE, weight: name === selected ? 3 : 1, ...fill };
            },
            onEachFeature: (f, layer) => {
                const name = (f.properties as { nom: string }).nom;
                const list = groups.get(name);
                const card = () => {
                    const env = list?.reduce((t, p) => t + p.envelope, 0) ?? 0;
                    return {
                        kind: 'zone' as const,
                        name: short(name),
                        count: list?.length ?? 0,
                        env,
                        rate: env ? (list!.reduce((t, p) => t + p.disbursed, 0) / env) * 100 : 0,
                        late: list?.filter((p) => toneOf(p.state) !== 'vert').length ?? 0,
                    };
                };
                layer.on('mouseover', () => hoverTo.current(card()));
                layer.on('mouseout', () => hoverTo.current(null));
                layer.on('click', () => {
                    setTool(null);
                    setSelected(name);
                });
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
            marker.on('mouseover', () => {
                marker.setRadius(9);
                hoverTo.current({
                    kind: 'project',
                    title: p.title,
                    code: p.code,
                    place: zone.label,
                    tone: tone.label,
                    amount: `${moneyShort(p.envelope)} FCFA`,
                    rate: pct(p.envelope ? (p.disbursed / p.envelope) * 100 : 0, 0),
                });
            });
            marker.on('mouseout', () => {
                marker.setRadius(7);
                hoverTo.current(null);
            });
            marker.on('click', () => setSelected(null));
            group.addLayer(marker);
        }
        layers.current.points = group.addTo(m);
    }, [points]);

    const legend = (() => {
        if (measure === 'aucun') return null;
        const values = [...groups.values()].map((list) => value(list)).filter((v): v is number => v !== null);
        const classes = classesOf(values);
        const text = (n: number) => (measure === 'montant' ? `${moneyShort(n)} FCFA` : measure === 'taux' ? pct(n, 0) : String(n));
        const rowsOf = Object.keys(classes.bounds)
            .map(Number)
            .sort((a, b) => a - b)
            .map((rank) => {
                const bound = classes.bounds[rank];
                return { color: PLAIN[rank - 1], label: bound.mini === bound.maxi ? text(bound.mini) : `${text(bound.mini)} à ${text(bound.maxi)}` };
            });
        return {
            title: `${MEASURES[measure]}, par ${LEVEL_ONE[level]}`,
            rows: [...rowsOf, { color: EMPTY, label: measure === 'retard' ? 'Aucun retard ou aucun projet' : 'Aucun projet' }],
        };
    })();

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

    const drawer = tool ?? (selected ? 'zone' : null);
    const toggleTool = (next: 'fonds' | 'tableau') => setTool((current) => (current === next ? null : next));
    const overview = () => {
        if (!map.current || !features.length) return;
        map.current.fitBounds(L.geoJSON({ type: 'FeatureCollection', features } as unknown as GeoJSON.FeatureCollection).getBounds(), { padding: [24, 24] });
    };

    return (
        <div ref={stage} className="dgf-map-stage absolute inset-0 overflow-hidden bg-[#eef1ef] dark:bg-[#1d1915]">
            <div ref={box} className="absolute inset-0" aria-label="Carte des projets" role="region" />

            <section className={cn('no-print absolute top-4 left-4 z-[1100] flex max-h-[calc(100%-2rem)] w-[272px] flex-col rounded-[5px] border border-[#d7dbd8] bg-white/95 text-[#273142] shadow-[0_1px_2px_rgba(16,24,20,0.08),0_10px_24px_-12px_rgba(16,24,20,0.35)] dark:border-white/10 dark:bg-[#273142]/95 dark:text-white', folded && 'w-auto')}>
                <div className="flex items-center gap-2 rounded-t-[5px] bg-[#27865B] px-3.5 py-3 text-white">
                    <h2 className="flex-1 text-sm font-bold">Carte des projets</h2>
                    <button type="button" aria-expanded={!folded} aria-label="Replier ou déplier le panneau" onClick={() => setFolded((v) => !v)} className="grid size-7 place-items-center rounded-[3px] bg-white/20 hover:bg-white/30">
                        <ChevronLeft className={cn('size-4', folded && 'rotate-180')} />
                    </button>
                </div>
                {!folded && (
                    <div className="overflow-y-auto px-3.5 pt-1 pb-3.5 text-sm">
                        <fieldset className="mt-3 min-w-0 border-0 p-0">
                            <legend className="text-dgf-muted mb-1 text-xs font-semibold">Découpage administratif</legend>
                            {(Object.keys(LEVELS) as Level[]).map((k) => (
                                <label key={k} className="flex items-center gap-2 py-1">
                                    <input type="radio" name="niveau" className="accent-[#27865B]" checked={level === k} onChange={() => setLevel(k)} />
                                    {LEVELS[k]}
                                </label>
                            ))}
                        </fieldset>
                        <fieldset className="mt-3 min-w-0 border-0 p-0">
                            <legend className="text-dgf-muted mb-1 text-xs font-semibold">Colorer les zones selon</legend>
                            {(Object.keys(MEASURES) as Measure[]).map((k) => (
                                <label key={k} className="flex items-center gap-2 py-1">
                                    <input type="radio" name="mesure" className="accent-[#27865B]" checked={measure === k} onChange={() => setMeasure(k)} />
                                    <span className="min-w-0">{MEASURES[k]}</span>
                                </label>
                            ))}
                        </fieldset>
                        <fieldset className="mt-3 min-w-0 border-0 p-0">
                            <legend className="text-dgf-muted mb-1 text-xs font-semibold">Projets à afficher</legend>
                            {(Object.keys(TONES) as Tone[]).map((k) => (
                                <label key={k} className="flex items-center gap-2 py-1">
                                    <input type="checkbox" className="accent-[#27865B]" checked={tones[k]} onChange={(e) => setTones({ ...tones, [k]: e.target.checked })} />
                                    <span aria-hidden className="size-2.5 rounded-full ring-2 ring-white" style={{ background: TONES[k].color }} />
                                    {TONES[k].label}
                                </label>
                            ))}
                            <label className="text-dgf-muted mt-2 block text-xs font-semibold">
                                Portefeuille
                                <select value={portfolio} onChange={(e) => setPortfolio(e.target.value)} className="text-dgf-ink mt-1 block h-8 w-full rounded-[5px] border border-[#d7dbd8] bg-white px-2 text-sm font-normal dark:border-white/15 dark:bg-[#1d1915] dark:text-white">
                                    <option value="">Tous les portefeuilles</option>
                                    {portfolios.map((c) => <option key={c}>{c}</option>)}
                                </select>
                            </label>
                            <label className="text-dgf-muted mt-2 block text-xs font-semibold">
                                Bailleur
                                <select value={donor} onChange={(e) => setDonor(e.target.value)} className="text-dgf-ink mt-1 block h-8 w-full rounded-[5px] border border-[#d7dbd8] bg-white px-2 text-sm font-normal dark:border-white/15 dark:bg-[#1d1915] dark:text-white">
                                    <option value="">Tous les bailleurs</option>
                                    {donors.map((d) => <option key={d}>{d}</option>)}
                                </select>
                            </label>
                        </fieldset>
                        <p className="text-dgf-muted mt-3 border-t border-[#EFEEEA] pt-3 text-[13px] dark:border-white/10">
                            <strong className="text-dgf-ink dark:text-white">{visible.length}</strong> projet(s) affiché(s) sur {projects.length}
                            <span className="mt-0.5 block">{counted} réparti(s) sur les régions · {moneyShort(shownAmount)} FCFA</span>
                            {unlocated > 0 && <span className="mt-1 block">{unlocated} sans localisation, absents de la carte.</span>}
                        </p>
                    </div>
                )}
            </section>

            <div className={cn('no-print pointer-events-none absolute top-4 right-4 z-[1100] w-[290px] rounded-[5px] bg-[rgba(24,32,28,0.9)] px-3.5 py-3 text-[13px] text-white max-xl:hidden', drawer && 'hidden')} aria-live="polite">
                {!hover && <p>Survolez une zone ou un projet.</p>}
                {hover?.kind === 'zone' && (
                    <>
                        <p className="text-xs text-white/70">{LEVELS[level]}</p>
                        <p className="mt-0.5 mb-1.5 text-[15px] font-bold text-[#f8b877]">{hover.name}</p>
                        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                            <dt className="text-white/70">Projets</dt><dd className="text-right font-semibold">{hover.count}</dd>
                            <dt className="text-white/70">Montant</dt><dd className="text-right font-semibold">{moneyShort(hover.env)} FCFA</dd>
                            <dt className="text-white/70">Décaissé</dt><dd className="text-right font-semibold">{pct(hover.rate, 0)}</dd>
                            <dt className="text-white/70">En retard</dt><dd className="text-right font-semibold">{hover.late}</dd>
                        </dl>
                    </>
                )}
                {hover?.kind === 'project' && (
                    <>
                        <p className="text-xs text-white/70">Projet · {hover.place}</p>
                        <p className="mt-0.5 mb-1.5 text-[15px] font-bold text-[#f8b877]">{hover.title}</p>
                        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                            <dt className="text-white/70">Code</dt><dd className="text-right font-semibold">{hover.code}</dd>
                            <dt className="text-white/70">Situation</dt><dd className="text-right font-semibold">{hover.tone}</dd>
                            <dt className="text-white/70">Montant</dt><dd className="text-right font-semibold">{hover.amount}</dd>
                            <dt className="text-white/70">Décaissé</dt><dd className="text-right font-semibold">{hover.rate}</dd>
                        </dl>
                    </>
                )}
            </div>

            <div role="toolbar" aria-label="Outils de la carte" className="no-print absolute top-1/2 right-4 z-[1100] flex -translate-y-1/2 flex-col gap-1.5 rounded-[5px] border border-[#d7dbd8] bg-white/95 p-1.5 shadow-[0_10px_24px_-12px_rgba(16,24,20,0.35)] max-md:top-auto max-md:bottom-4 max-md:translate-y-0 dark:border-white/10 dark:bg-[#273142]">
                <button type="button" title="Tableau par zone" aria-label="Tableau par zone" aria-pressed={tool === 'tableau'} onClick={() => toggleTool('tableau')} className={cn('grid size-9 place-items-center rounded-[5px] border border-[#d7dbd8] dark:border-white/15', tool === 'tableau' ? 'border-[#27865B] bg-[#27865B] text-white' : 'text-dgf-ink hover:text-[#9C5118] dark:text-white')}><Table2 className="size-4" /></button>
                <button type="button" title="Fonds de carte" aria-label="Fonds de carte" aria-pressed={tool === 'fonds'} onClick={() => toggleTool('fonds')} className={cn('grid size-9 place-items-center rounded-[5px] border border-[#d7dbd8] dark:border-white/15', tool === 'fonds' ? 'border-[#27865B] bg-[#27865B] text-white' : 'text-dgf-ink hover:text-[#9C5118] dark:text-white')}><Layers className="size-4" /></button>
                <button type="button" title="Plein écran" aria-label="Plein écran" aria-pressed={full} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen())} className={cn('grid size-9 place-items-center rounded-[5px] border border-[#d7dbd8] dark:border-white/15', full ? 'border-[#27865B] bg-[#27865B] text-white' : 'text-dgf-ink hover:text-[#9C5118] dark:text-white')}><Maximize2 className="size-4" /></button>
                <button type="button" title="Imprimer la carte" aria-label="Imprimer la carte" onClick={() => { overview(); window.print(); }} className="text-dgf-ink grid size-9 place-items-center rounded-[5px] border border-[#d7dbd8] hover:text-[#9C5118] dark:border-white/15 dark:text-white"><Printer className="size-4" /></button>
            </div>

            {drawer && (
                <aside className="no-print absolute top-4 right-[4.5rem] bottom-4 z-[1100] flex w-[400px] max-w-[calc(100%-7rem)] flex-col rounded-[5px] border border-[#d7dbd8] bg-white/95 text-sm shadow-[0_10px_24px_-12px_rgba(16,24,20,0.35)] dark:border-white/10 dark:bg-[#273142] dark:text-white">
                    <div className="flex items-center gap-2 border-b border-[#EFEEEA] px-3.5 py-3 dark:border-white/10">
                        <h2 className="flex-1 text-sm font-bold">{drawer === 'fonds' ? 'Fonds de carte' : drawer === 'tableau' ? 'Tableau par zone' : short(chosen?.name ?? selected ?? '')}</h2>
                        <button type="button" aria-label="Fermer le volet" onClick={() => { setTool(null); if (drawer === 'zone') setSelected(null); }} className="grid size-7 place-items-center rounded-[3px] bg-[#F3F5F3] dark:bg-white/10"><X className="size-4" /></button>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
                        {drawer === 'fonds' && (
                            <div className="grid gap-2">
                                {(Object.keys(FONDS) as (keyof typeof FONDS)[]).map((k) => (
                                    <label key={k} className={cn('flex items-start gap-2.5 rounded-[5px] border p-2.5', fond === k ? 'border-[#27865B]' : 'border-[#d7dbd8] dark:border-white/15')}>
                                        <input type="radio" name="fond" className="mt-1 accent-[#27865B]" checked={fond === k} onChange={() => setFond(k)} />
                                        <span><strong className="block">{FONDS[k].label}</strong><small className="text-dgf-muted block">{FONDS[k].note}</small></span>
                                    </label>
                                ))}
                                <p className="text-dgf-muted text-xs">Imagerie satellite : pas proposée. OpenStreetMap et OpenTopoMap demandent une connexion.</p>
                            </div>
                        )}
                        {drawer === 'tableau' && (
                            <table className="w-full text-[13px]">
                                <thead className="text-dgf-muted text-xs">
                                    <tr><th className="py-1.5 text-left font-semibold">Zone</th><th className="py-1.5 text-right font-semibold">Projets</th><th className="py-1.5 text-right font-semibold">Montant</th><th className="py-1.5 text-right font-semibold">Décaissé</th><th className="py-1.5 text-right font-semibold">Retard</th></tr>
                                </thead>
                                <tbody>
                                    {rows.map((r) => (
                                        <tr key={r.name} className="border-t border-[#EFEEEA] dark:border-white/10">
                                            <td className="py-1.5"><button type="button" className="dgf-link text-left font-semibold" onClick={() => zoomTo(r.name)}>{short(r.name)}</button></td>
                                            <td className="dgf-num py-1.5 text-right">{r.count}</td>
                                            <td className="dgf-num py-1.5 text-right">{moneyShort(r.env)}</td>
                                            <td className="dgf-num py-1.5 text-right">{pct(r.rate, 0)}</td>
                                            <td className="dgf-num py-1.5 text-right">{r.late}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                        {drawer === 'zone' && chosen && (
                            <ul className="divide-y divide-[#EFEEEA] dark:divide-white/10">
                                {chosen.list.map((p) => (
                                    <li key={p.id} className="py-2.5">
                                        <a href={`/projets/${p.id}`} className="text-dgf-ink font-bold hover:text-[#9C5118] dark:text-white">{p.title}</a>
                                        <span className="text-dgf-muted block text-xs">{p.code} · {p.donors.join(', ') || 'bailleur non renseigné'}</span>
                                        <span className="mt-1 flex items-center gap-2 text-xs"><span aria-hidden className="size-2.5 rounded-full" style={{ background: TONES[toneOf(p.state)].color }} />{TONES[toneOf(p.state)].label} · {pct(p.envelope ? (p.disbursed / p.envelope) * 100 : 0, 0)} décaissés</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </aside>
            )}

            {legend && (
                <div className={cn('pointer-events-none absolute bottom-4 z-[1100] max-w-[250px] rounded-[5px] border border-[#d7dbd8] bg-white/95 px-3 py-2.5 text-xs shadow-[0_10px_24px_-12px_rgba(16,24,20,0.35)] dark:border-white/10 dark:bg-[#273142]/95', folded ? 'left-4' : 'left-[304px]')}>
                    <p className="text-dgf-muted mb-1.5 font-semibold">{legend.title}</p>
                    <ul>
                        {legend.rows.map((row) => (
                            <li key={row.label} className="flex items-center gap-2 py-0.5">
                                <span className="h-3 w-[18px] shrink-0 border" style={{ background: row.color, borderColor: STROKE }} />
                                <span className="text-dgf-ink dark:text-white">{row.label}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
