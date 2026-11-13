import { useId } from 'react';

/**
 * Entry-screen scene: an isometric illustration of what public development financing builds.
 * Financing agreements (loan, grant, co-financing) and the State counterpart reach the public-finance building
 * (DGF), which funds project sites: school, health centre, road works, solar energy, drinking water, agriculture.
 * Each site carries an execution ring; a card shows planned vs realised disbursements.
 * Generic, illustrative scene: no real building, donor, project or amount is depicted.
 */

type Pt = [number, number];
const S = 22;
const O: Pt = [1130, 404];
/** Isometric projection of grid (x, y, height z) to screen. */
const P = (x: number, y: number, z = 0): Pt => [O[0] + (x - y) * S * 0.866, O[1] + (x + y) * S * 0.5 - z * S];
const pts = (...p: Pt[]) => p.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');

type Faces = { top: string; right: string; left: string; stroke?: string };
const WALL: Faces = { top: '#FFFFFF', right: '#F4E8DA', left: '#EAD8C3', stroke: '#DCC6AC' };

function Box({ x, y, w, d, h, z = 0, f = WALL }: { x: number; y: number; w: number; d: number; h: number; z?: number; f?: Faces }) {
    const st = { stroke: f.stroke ?? '#DCC6AC', strokeWidth: 0.8, strokeLinejoin: 'round' as const };
    return (
        <g>
            <polygon points={pts(P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h))} fill={f.right} {...st} />
            <polygon points={pts(P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h))} fill={f.left} {...st} />
            <polygon points={pts(P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h))} fill={f.top} {...st} />
        </g>
    );
}

/** Gable roof with the ridge along x. */
function Roof({ x, y, w, d, z, h, light = '#F47F00', dark = '#C86400' }: { x: number; y: number; w: number; d: number; z: number; h: number; light?: string; dark?: string }) {
    const r = y + d / 2;
    return (
        <g stroke="#B85C00" strokeWidth="0.8" strokeLinejoin="round">
            <polygon points={pts(P(x, y + d, z), P(x + w, y + d, z), P(x + w, r, z + h), P(x, r, z + h))} fill={light} />
            <polygon points={pts(P(x + w, y, z), P(x + w, y + d, z), P(x + w, r, z + h))} fill={dark} />
        </g>
    );
}

function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
    const [bx, by] = P(x, y);
    return (
        <g>
            <ellipse cx={bx} cy={by} rx={7 * s} ry={3.5 * s} fill="#E7DCCD" />
            <rect x={bx - 1.5} y={by - 12 * s} width="3" height={12 * s} fill="#C9B29A" />
            <circle cx={bx} cy={by - 17 * s} r={9 * s} fill="#A9D7BA" />
            <circle cx={bx - 3 * s} cy={by - 19 * s} r={5 * s} fill="#C6E6D1" />
        </g>
    );
}

// Sites, their label anchor (grid) and decorative execution progress.
const SITES: { key: string; label: string; at: [number, number, number]; p: number; counterpart?: boolean }[] = [
    { key: 'school', label: 'École', at: [-6.4, -6.4, 3.8], p: 0.72 },
    { key: 'health', label: 'Centre de santé', at: [7.7, -5.9, 4], p: 0.55, counterpart: true },
    { key: 'solar', label: 'Énergie solaire', at: [-10.6, -1.2, 1.2], p: 0.38 },
    { key: 'water', label: 'Eau potable', at: [-4.6, 8.2, 5.4], p: 0.85, counterpart: true },
    { key: 'farm', label: 'Agriculture', at: [7, 7, 1.4], p: 0.6 },
    { key: 'road', label: 'Route en travaux', at: [8, 1.2, 1.6], p: 0.3 },
];
const HUB_TOP = P(0, 0, 4.6);
// White sheet carrying the scene: curved left and bottom edges over the orange field.
const SHEET = 'M640 0 H1600 V735 C 1420 790, 1240 700, 1060 742 C 900 780, 760 742, 690 660 C 610 566, 668 452, 628 340 C 596 250, 668 160, 640 0 Z';
const RING = 2 * Math.PI * 9;

const AGREEMENTS = [
    { label: 'Prêt', at: [700, 92] as Pt },
    { label: 'Don', at: [760, 142] as Pt },
    { label: 'Cofinancement', at: [700, 192] as Pt },
];
const COUNTERPART_AT: Pt = [1318, 118];

const curve = ([x1, y1]: Pt, [x2, y2]: Pt, lift = 60) => `M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.min(y1, y2) - lift} ${x2} ${y2}`;
const font = 'Public Sans Variable, sans-serif';
const serif = 'Source Serif 4 Variable, serif';
const halo = { stroke: '#FFFCF8', strokeWidth: 5, strokeLinejoin: 'round' as const, paintOrder: 'stroke' as const };
const QUARTERS = [0.42, 0.55, 0.5, 0.68, 0.62, 0.8, 0.74, 0.9];

/** `view` crops the scene (e.g. the illustration alone on phones); default is the full 1600×900 scene. */
export function FinancingBackdrop({ view = '0 0 1600 900' }: { view?: string }) {
    // Unique ids: several instances can coexist (one may be display:none, which breaks shared url(#id) refs).
    const uid = useId().replace(/:/g, '');
    const id = (name: string) => `${uid}-${name}`;
    const ref = (name: string) => `url(#${id(name)})`;

    const ground = [P(-11, -11), P(11, -11), P(11, 11), P(-11, 11)];
    const depth = 16;

    return (
        <svg viewBox={view} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden focusable="false">
            <defs>
                {/* faint isometric lattice across the whole canvas: the scene continues beyond the plateau */}
                <pattern id={id('iso-a')} width="38.1" height="22" patternUnits="userSpaceOnUse" patternTransform="skewX(-60)">
                    <line x1="0" y1="0" x2="0" y2="22" stroke="#F1E6D8" strokeWidth="0.8" />
                </pattern>
                <pattern id={id('iso-b')} width="38.1" height="22" patternUnits="userSpaceOnUse" patternTransform="skewX(60)">
                    <line x1="0" y1="0" x2="0" y2="22" stroke="#F1E6D8" strokeWidth="0.8" />
                </pattern>
                <radialGradient id={id('glow')} cx="0.5" cy="0.45" r="0.55">
                    <stop offset="0" stopColor="#FFE4C6" stopOpacity="0.85" />
                    <stop offset="1" stopColor="#FFE4C6" stopOpacity="0" />
                </radialGradient>
                <linearGradient id={id('flow')} x1="0" x2="1">
                    <stop offset="0" stopColor="#F47F00" stopOpacity="0.25" />
                    <stop offset="1" stopColor="#DC7000" stopOpacity="0.7" />
                </linearGradient>
                {/* Côte d'Ivoire colours: burnt orange → vivid orange → amber, deep green → green */}
                <linearGradient id={id('orange')} x1="0" y1="0" x2="1" y2="0.35">
                    <stop offset="0" stopColor="#A84D00" />
                    <stop offset="0.32" stopColor="#CF6200" />
                    <stop offset="0.62" stopColor="#F47F00" />
                    <stop offset="1" stopColor="#FF9F33" />
                </linearGradient>
                <linearGradient id={id('green')} x1="0" x2="1">
                    <stop offset="0" stopColor="#006B32" />
                    <stop offset="0.5" stopColor="#009A44" />
                    <stop offset="1" stopColor="#1DB866" />
                </linearGradient>
                <clipPath id={id('sheet')}>
                    <path d={SHEET} />
                </clipPath>
            </defs>

            <rect width="1600" height="900" fill={ref('orange')} />
            {/* soft light discs give depth to the orange field */}
            <circle cx="260" cy="170" r="260" fill="#FFFFFF" fillOpacity="0.06" />
            <circle cx="420" cy="620" r="190" fill="#FFFFFF" fillOpacity="0.05" />

            {/* white sheet with curved edges carrying the project scene */}
            <path d={SHEET} fill="#FFFCF8" />
            <g clipPath={ref('sheet')}>
                <rect width="1600" height="900" fill={ref('iso-a')} />
                <rect width="1600" height="900" fill={ref('iso-b')} />
                <ellipse cx="1130" cy="400" rx="560" ry="360" fill={ref('glow')} />
            </g>
            <path d={SHEET} fill="none" stroke="#FFFFFF" strokeWidth="6" strokeOpacity="0.6" />

            {/* green wave with a white thread along the bottom */}
            <path d="M0 772 C 260 712, 470 842, 760 800 S 1250 712, 1600 778 V900 H0 Z" fill={ref('green')} />
            <path d="M0 752 C 260 692, 470 822, 760 780 S 1250 692, 1600 758" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeOpacity="0.9" />

            {/* Plateau */}
            <polygon points={pts(ground[3], ground[2], [ground[2][0], ground[2][1] + depth], [ground[3][0], ground[3][1] + depth])} fill="#EAD5BD" />
            <polygon points={pts(ground[2], ground[1], [ground[1][0], ground[1][1] + depth], [ground[2][0], ground[2][1] + depth])} fill="#F3E3D0" />
            <polygon points={pts(...ground)} fill="#FFFFFF" stroke="#E6D3BC" strokeWidth="1.2" />
            <g stroke="#F4EBDF" strokeWidth="0.8">
                {Array.from({ length: 21 }, (_, i) => i - 10).map((k) => (
                    <g key={k}>
                        <line x1={P(k, -11)[0]} y1={P(k, -11)[1]} x2={P(k, 11)[0]} y2={P(k, 11)[1]} />
                        <line x1={P(-11, k)[0]} y1={P(-11, k)[1]} x2={P(11, k)[0]} y2={P(11, k)[1]} />
                    </g>
                ))}
            </g>

            {/* Road with works, from the hub to the east */}
            <polygon points={pts(P(2.6, 0.4), P(11, 0.4), P(11, 2), P(2.6, 2))} fill="#E9E1D6" stroke="#D8CBBB" strokeWidth="0.8" />
            <polygon points={pts(P(2.6, 0.4), P(7, 0.4), P(7, 2), P(2.6, 2))} fill="#5E6675" />
            <line x1={P(2.8, 1.2)[0]} y1={P(2.8, 1.2)[1]} x2={P(6.8, 1.2)[0]} y2={P(6.8, 1.2)[1]} stroke="#FFFFFF" strokeWidth="1.4" strokeDasharray="6 6" />
            {[7.6, 8.6, 9.6].map((x) => {
                const [cx, cy] = P(x, 1.2);
                return <path key={x} d={`M${cx - 4} ${cy} L${cx} ${cy - 11} L${cx + 4} ${cy} Z`} fill="#F47F00" stroke="#FFFFFF" strokeWidth="0.8" />;
            })}
            {/* Solar energy */}
            {[0, 1, 2].map((r) =>
                [0, 1, 2, 3].map((c) => {
                    const x = -10.4 + c * 1.1;
                    const y = -3.6 + r * 1.2;
                    return (
                        <polygon
                            key={`${r}-${c}`}
                            points={pts(P(x, y, 0.5), P(x + 0.9, y, 0.5), P(x + 0.9, y + 1, 0.15), P(x, y + 1, 0.15))}
                            fill="#3A4252"
                            stroke="#F47F00"
                            strokeWidth="0.9"
                        />
                    );
                }),
            )}

            {/* School */}
            <Box x={-8} y={-8} w={3.2} d={2} h={1.5} />
            <Roof x={-8} y={-8} w={3.2} d={2} z={1.5} h={0.9} />
            {[-7.6, -6.6, -5.6].map((x) => (
                <polygon key={x} points={pts(P(x, -6, 0.5), P(x + 0.5, -6, 0.5), P(x + 0.5, -6, 1.1), P(x, -6, 1.1))} fill="#FFF1E3" stroke="#DCC6AC" strokeWidth="0.6" />
            ))}

            {/* Health centre */}
            <Box x={6.4} y={-7.2} w={2.6} d={2.6} h={2.1} />
            <g transform={`translate(${P(9, -5.9, 1.2)[0]} ${P(9, -5.9, 1.2)[1]}) skewY(-30)`}>
                <rect x="5" y="-9" width="6" height="18" fill="#009A44" />
                <rect x="-1" y="-3" width="18" height="6" fill="#009A44" />
            </g>

            {/* Water tower */}
            <g stroke="#C9B29A" strokeWidth="1.6">
                {[
                    [-5.05, 7.75],
                    [-4.15, 7.75],
                    [-5.05, 8.65],
                    [-4.15, 8.65],
                ].map(([x, y]) => (
                    <line key={`${x}${y}`} x1={P(x, y)[0]} y1={P(x, y)[1]} x2={P(-4.6, 8.2, 3.4)[0]} y2={P(-4.6, 8.2, 3.4)[1]} />
                ))}
            </g>
            {(() => {
                const [cx, cy] = P(-4.6, 8.2, 3.4);
                return (
                    <g>
                        <path d={`M${cx - 18} ${cy} L${cx - 18} ${cy - 22} A18 8 0 0 1 ${cx + 18} ${cy - 22} L${cx + 18} ${cy} A18 8 0 0 1 ${cx - 18} ${cy}`} fill="#FFFFFF" stroke="#DC7000" strokeWidth="1.2" />
                        <ellipse cx={cx} cy={cy - 22} rx="18" ry="8" fill="#FFF1E3" stroke="#DC7000" strokeWidth="1.2" />
                        <path d={`M${cx - 18} ${cy - 9} A18 8 0 0 0 ${cx + 18} ${cy - 9}`} fill="none" stroke="#F47F00" strokeWidth="3" />
                    </g>
                );
            })()}

            {/* Agriculture: irrigated plots */}
            {[0, 1, 2, 3, 4].map((k) => (
                <polygon key={k} points={pts(P(4.6 + k, 5), P(5.5 + k, 5), P(5.5 + k, 9), P(4.6 + k, 9))} fill={k % 2 ? '#EAF6EF' : '#FFF1E3'} stroke={k % 2 ? '#B8DEC6' : '#F4D2AB'} strokeWidth="0.8" />
            ))}
            {[5.5, 6.5, 7.5, 8.5].map((y) => (
                <line key={y} x1={P(4.6, y)[0]} y1={P(4.6, y)[1]} x2={P(9.5, y)[0]} y2={P(9.5, y)[1]} stroke="#9FD0B2" strokeWidth="0.9" strokeDasharray="3 4" />
            ))}

            {/* Trees */}
            {[
                [-3.6, -8.6, 1],
                [-9.6, -6.4, 0.8],
                [1.6, -9.4, 0.9],
                [4.2, -4.4, 1],
                [-7.6, 3.4, 0.9],
                [-1.6, 9.4, 1],
                [2.4, 6.6, 0.9],
                [10, 3.6, 1],
                [-9.4, 9, 0.8],
            ].map(([x, y, s]) => (
                <Tree key={`${x}${y}`} x={x} y={y} s={s} />
            ))}

            {/* Public-finance building (DGF): plinth, colonnade block, entablature */}
            <Box x={-2.6} y={-2.6} w={5.2} d={5.2} h={0.5} f={{ top: '#FBF4EA', right: '#EFDFCB', left: '#E3CEB4', stroke: '#D4BB9C' }} />
            <Box x={-2} y={-2} w={4} d={4} h={3.4} z={0.5} f={{ top: '#FFFFFF', right: '#F6ECDF', left: '#EDDCC7', stroke: '#D4BB9C' }} />
            {[-1.5, -0.7, 0.1, 0.9, 1.6].map((x) => (
                <line key={`l${x}`} x1={P(x, 2, 0.6)[0]} y1={P(x, 2, 0.6)[1]} x2={P(x, 2, 3.3)[0]} y2={P(x, 2, 3.3)[1]} stroke="#D4BB9C" strokeWidth="2.2" />
            ))}
            {[-1.5, -0.7, 0.1, 0.9, 1.6].map((y) => (
                <line key={`r${y}`} x1={P(2, y, 0.6)[0]} y1={P(2, y, 0.6)[1]} x2={P(2, y, 3.3)[0]} y2={P(2, y, 3.3)[1]} stroke="#DCC6AC" strokeWidth="2.2" />
            ))}
            <Box x={-2.2} y={-2.2} w={4.4} d={4.4} h={0.5} z={3.9} f={{ top: '#FFF1E3', right: '#F47F00', left: '#DC7000', stroke: '#C86400' }} />
            <Box x={-1.1} y={-1.1} w={2.2} d={2.2} h={0.35} z={4.4} f={{ top: '#FFFFFF', right: '#F6ECDF', left: '#EDDCC7', stroke: '#D4BB9C' }} />

            {/* Financing flows: agreements → building → project sites; State counterpart in green */}
            <g fill="none" strokeLinecap="round">
                {AGREEMENTS.map((a) => (
                    <path key={a.label} d={curve([a.at[0] + 60, a.at[1] + 18], HUB_TOP, 40)} stroke={ref('flow')} strokeWidth="5" />
                ))}
                <path d={curve([COUNTERPART_AT[0] - 10, COUNTERPART_AT[1] + 24], HUB_TOP, 30)} stroke="#009A44" strokeOpacity="0.55" strokeWidth="4" strokeDasharray="7 5" />
                {SITES.map((s) => {
                    const to = P(...s.at);
                    return <path key={s.key} d={curve(HUB_TOP, [to[0], to[1] + 14], 70)} stroke="#F47F00" strokeOpacity="0.55" strokeWidth="2.4" />;
                })}
                {SITES.map((s, i) => {
                    const to = P(...s.at);
                    return <path key={s.key} d={curve(HUB_TOP, [to[0], to[1] + 14], 70)} stroke="#DC7000" strokeWidth="2.4" strokeDasharray="2 14" className="dgf-tracer" style={{ animationDelay: `${i * -1.7}s` }} />;
                })}
                {SITES.filter((s) => s.counterpart).map((s) => {
                    const to = P(...s.at);
                    return <path key={s.key} d={curve(HUB_TOP, [to[0], to[1] + 14], 110)} stroke="#009A44" strokeOpacity="0.55" strokeWidth="1.6" strokeDasharray="5 5" />;
                })}
            </g>

            {/* Building label */}
            <g fontFamily={font}>
                {/* label up-right of the building so the school behind stays visible */}
                <path d={`M${HUB_TOP[0] + 6} ${HUB_TOP[1] - 4} L${HUB_TOP[0] + 40} ${HUB_TOP[1] - 54}`} stroke="#F47F00" strokeWidth="1.4" fill="none" />
                <rect x={HUB_TOP[0] + 40} y={HUB_TOP[1] - 100} width="176" height="46" rx="10" fill="#FFFFFF" stroke="#F47F00" strokeWidth="1.6" />
                <text x={HUB_TOP[0] + 128} y={HUB_TOP[1] - 80} textAnchor="middle" fontFamily={serif} fontSize="15" fontWeight="700" fill="#202733">
                    Financements publics
                </text>
                <text x={HUB_TOP[0] + 128} y={HUB_TOP[1] - 64} textAnchor="middle" fontSize="10.5" fontWeight="600" letterSpacing="0.5" fill="#A85300">
                    Conventions et suivi
                </text>
            </g>

            {/* Financing agreements floating in */}
            {AGREEMENTS.map((a) => (
                <g key={a.label} transform={`translate(${a.at[0]} ${a.at[1]})`} fontFamily={font}>
                    <rect width="122" height="38" rx="8" fill="#FFFFFF" stroke="#EADFD1" />
                    <path d="M10 8H22L27 13V30H10Z" fill="#FFF1E3" stroke="#DC7000" strokeWidth="1.1" />
                    <path d="M22 8V13H27" fill="none" stroke="#DC7000" strokeWidth="1.1" />
                    <text x="36" y="17" fontSize="9.5" fontWeight="600" letterSpacing="0.8" fill="#8A5A2B">
                        CONVENTION
                    </text>
                    <text x="36" y="30" fontSize="12.5" fontWeight="700" fill="#202733">
                        {a.label}
                    </text>
                </g>
            ))}
            <text x="700" y="74" fontFamily={font} fontSize="11" fontWeight="600" letterSpacing="1" fill="#8A5A2B" {...halo}>
                PARTENAIRES TECHNIQUES ET FINANCIERS
            </text>
            <g transform={`translate(${COUNTERPART_AT[0]} ${COUNTERPART_AT[1]})`} fontFamily={font}>
                <rect width="150" height="40" rx="8" fill="#FFFFFF" stroke="#9BD0B0" />
                <rect x="10" y="12" width="16" height="16" rx="3" fill="#EAF6EF" stroke="#009A44" />
                <path d="M14 20h8M18 16v8" stroke="#00783A" strokeWidth="1.6" strokeLinecap="round" />
                <text x="34" y="18" fontSize="11.5" fontWeight="700" fill="#202733">
                    Contrepartie de l’État
                </text>
                <text x="34" y="31" fontSize="10.5" fill="#00783A">
                    budget national
                </text>
            </g>

            {/* Site badges with execution rings */}
            {SITES.map((s) => {
                const [x, y] = P(...s.at);
                const w = s.label.length * 7 + 40;
                return (
                    <g key={s.key} transform={`translate(${x - w / 2} ${y - 16})`} fontFamily={font}>
                        <rect width={w} height="28" rx="14" fill="#FFFFFF" stroke="#EADFD1" />
                        <g transform="translate(15 14)">
                            <circle r="9" fill="none" stroke="#F1E6D8" strokeWidth="3" />
                            <circle r="9" fill="none" stroke={s.p > 0.8 ? '#009A44' : '#F47F00'} strokeWidth="3" strokeDasharray={`${s.p * RING} ${RING}`} strokeLinecap="round" transform="rotate(-90)" />
                        </g>
                        <text x="31" y="18.5" fontSize="12.5" fontWeight="650" fill="#202733">
                            {s.label}
                        </text>
                    </g>
                );
            })}

            {/* Disbursements: planned vs realised */}
            <g transform="translate(1250 700)" fontFamily={font}>
                <rect width="250" height="128" rx="10" fill="#FFFFFF" stroke="#EADFD1" />
                <text x="16" y="24" fontSize="10.5" fontWeight="700" letterSpacing="1" fill="#8A5A2B">
                    DÉCAISSEMENTS
                </text>
                <text x="16" y="38" fontSize="10.5" fill="#687386">
                    prévu / réalisé · contre-valeur FCFA
                </text>
                <line x1="16" x2="234" y1="112" y2="112" stroke="#E3D3BF" />
                {QUARTERS.map((v, k) => (
                    <g key={k} transform={`translate(${18 + k * 27} 0)`}>
                        <rect x="0" y={112 - Math.min(v + 0.12, 1) * 60} width="18" height={Math.min(v + 0.12, 1) * 60} rx="3" fill="#FFFCF8" stroke="#DC7000" strokeDasharray="3 3" />
                        <rect x="3" y={112 - v * 60} width="12" height={v * 60} rx="2" fill="#F47F00" fillOpacity={0.5 + k * 0.06} />
                    </g>
                ))}
            </g>
        </svg>
    );
}
