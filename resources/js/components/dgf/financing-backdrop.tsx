import { useId } from 'react';
import { BFA, CIV, GHA, GIN, LBR, MLI } from './geo-ci';

/**
 * Entry-screen scene: public development financing in Côte d'Ivoire, as followed by the DGF.
 *   Instruments (loans, grants, co-financing) arrive from partners through the Gulf of Guinea;
 *   the State counterpart comes from the national budget;
 *   financing agreements, concluded and tracked in Abidjan, fund programmes, which fund project sites;
 *   execution is monitored (progress rings, agreement milestones, planned vs realised disbursements).
 * Real geography (Natural Earth, public domain) and real city positions. Every flow, size, ring and bar is
 * illustrative: no donor, project, programme or amount is real.
 */

type Pt = readonly [number, number];
const HUB: Pt = [1257, 696]; // Abidjan

const PROGRAMMES = [
    { key: 'infra', name: 'Infrastructures', at: [1236, 318] as Pt, counterpart: true },
    { key: 'social', name: 'Services sociaux', at: [1150, 612] as Pt, counterpart: true },
    { key: 'prod', name: 'Production', at: [1062, 706] as Pt, counterpart: false },
];

// Project sites at real city positions; `p` = decorative progress of the ring, not a value.
const SITES = [
    { name: 'Korhogo', x: 1069, y: 211, prog: 'infra', p: 0.7, side: 'right' },
    { name: 'Odienné', x: 843, y: 205, prog: 'infra', p: 0.35, side: 'right' },
    { name: 'Bouna', x: 1376, y: 233, prog: 'infra', p: 0.55, side: 'left' },
    { name: 'Bondoukou', x: 1400, y: 379, prog: 'infra', p: 0.8, side: 'left' },
    { name: 'Abengourou', x: 1319, y: 533, prog: 'infra', p: 0.45, side: 'right' },
    { name: 'Bouaké', x: 1139, y: 420, prog: 'social', p: 0.65, side: 'right' },
    { name: 'Yamoussoukro', x: 1110, y: 523, prog: 'social', p: 0.9, side: 'right' },
    { name: 'Daloa', x: 973, y: 515, prog: 'social', p: 0.5, side: 'left' },
    { name: 'Séguéla', x: 947, y: 388, prog: 'social', p: 0.3, side: 'right' },
    { name: 'Man', x: 844, y: 453, prog: 'prod', p: 0.6, side: 'left' },
    { name: 'Soubré', x: 954, y: 644, prog: 'prod', p: 0.75, side: 'right' },
    { name: 'San-Pédro', x: 950, y: 767, prog: 'prod', p: 0.4, side: 'left' },
] as const;

// External instruments entering from the open sea to Abidjan.
const INSTRUMENTS = [
    { y: 772, w: 30, label: 'Prêts', sub: 'multilatéraux et bilatéraux', tags: 'UC · DTS · EUR' },
    { y: 822, w: 22, label: 'Dons', sub: 'partenaires techniques et financiers', tags: 'EUR · JPY' },
    { y: 866, w: 16, label: 'Cofinancements', sub: 'fonds et banques', tags: 'USD' },
];
const inflow = (y: number) => `M-20 ${y} C 520 ${y + 10}, 980 ${y - 10}, ${HUB[0]} ${HUB[1]}`;
const counterpartFlow = `M1356 772 C 1320 772, 1290 740, ${HUB[0] + 8} ${HUB[1] + 6}`;

const arc = ([x1, y1]: Pt, [x2, y2]: Pt, bend: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    return `M${x1} ${y1} Q${(x1 + x2) / 2 - (dy / len) * bend} ${(y1 + y2) / 2 + (dx / len) * bend} ${x2} ${y2}`;
};

const QUARTERS = [0.42, 0.55, 0.5, 0.68, 0.62, 0.8, 0.74, 0.9];
const font = 'Public Sans Variable, sans-serif';
const serif = 'Source Serif 4 Variable, serif';
// Paper halo behind labels so flows never cut through text.
const halo = { stroke: '#FFFCF8', strokeWidth: 5, strokeLinejoin: 'round' as const, paintOrder: 'stroke' as const };
const RING = 2 * Math.PI * 11;

/** `view` crops the scene (e.g. the country alone on phones); default is the full 1600×900 scene. */
export function FinancingBackdrop({ view = '0 0 1600 900' }: { view?: string }) {
    // Unique ids: several instances can coexist (one may be display:none, which breaks shared url(#id) refs).
    const uid = useId().replace(/:/g, '');
    const id = (name: string) => `${uid}-${name}`;
    const ref = (name: string) => `url(#${id(name)})`;

    return (
        <svg viewBox={view} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden focusable="false">
            <defs>
                <pattern id={id('sea')} width="1600" height="9" patternUnits="userSpaceOnUse">
                    <line x1="0" x2="1600" y1="4.5" y2="4.5" stroke="#F0E2D0" strokeWidth="0.8" />
                </pattern>
                <pattern id={id('dots')} width="11" height="11" patternUnits="userSpaceOnUse">
                    <circle cx="5.5" cy="5.5" r="1.25" fill="#F47F00" fillOpacity="0.3" />
                </pattern>
                <clipPath id={id('civ')}>
                    <path d={CIV} />
                </clipPath>
                <radialGradient id={id('density')}>
                    <stop offset="0" stopColor="#F47F00" stopOpacity="0.26" />
                    <stop offset="1" stopColor="#F47F00" stopOpacity="0" />
                </radialGradient>
                <linearGradient id={id('inflow')} x1="0" x2="1">
                    <stop offset="0" stopColor="#F47F00" stopOpacity="0.08" />
                    <stop offset="0.6" stopColor="#F47F00" stopOpacity="0.3" />
                    <stop offset="1" stopColor="#DC7000" stopOpacity="0.55" />
                </linearGradient>
            </defs>

            {/* Gulf of Guinea: cartographic hatching on paper */}
            <rect width="1600" height="900" fill="#FFFCF8" />
            <rect width="1600" height="900" fill={ref('sea')} />

            <g transform="translate(800 380) scale(0.94) translate(-800 -380)">
                {/* Neighbouring countries, quiet */}
                <g fill="#FFFFFF" stroke="#E6D8C5" strokeWidth="1.2">
                    {[GIN, LBR, MLI, BFA, GHA].map((d, i) => (
                        <path key={i} d={d} />
                    ))}
                </g>
                <g fontFamily={font} fontSize="13" fontWeight="600" letterSpacing="3" fill="#B9A890">
                    <text x="880" y="44">MALI</text>
                    <text x="1080" y="44">BURKINA FASO</text>
                    <text x="1490" y="470" transform="rotate(90 1490 470)">GHANA</text>
                    <text x="672" y="690">LIBERIA</text>
                    <text x="560" y="300">GUINÉE</text>
                </g>
                <text x="330" y="705" fontFamily={serif} fontStyle="italic" fontSize="22" letterSpacing="4" fill="#C9AF8E">
                    Golfe de Guinée
                </text>

                {/* Côte d'Ivoire */}
                <path d={CIV} fill="#FFF4E8" />
                <rect width="1600" height="900" fill={ref('dots')} clipPath={ref('civ')} />
                {SITES.map((s) => (
                    <circle key={s.name} cx={s.x} cy={s.y} r={60 + s.p * 50} fill={ref('density')} clipPath={ref('civ')} />
                ))}
                <path d={CIV} fill="none" stroke="#F47F00" strokeWidth="2.2" strokeLinejoin="round" />
                <text x="868" y="316" fontFamily={serif} fontSize="28" fontWeight="600" letterSpacing="7" fill="#A85300" fillOpacity="0.85" {...halo}>
                    CÔTE D’IVOIRE
                </text>

                {/* External instruments across the gulf to Abidjan */}
                <g fill="none">
                    {INSTRUMENTS.map((f) => (
                        <path key={f.label} d={inflow(f.y)} stroke={ref('inflow')} strokeWidth={f.w} strokeLinecap="round" />
                    ))}
                    {INSTRUMENTS.map((f, i) => (
                        <path key={f.label} d={inflow(f.y)} stroke="#DC7000" strokeWidth="1.4" strokeDasharray="2 16" strokeLinecap="round" opacity="0.6" className="dgf-tracer" style={{ animationDelay: `${i * -2.2}s` }} />
                    ))}
                    {/* State counterpart from the national budget */}
                    <path d={counterpartFlow} stroke="#009A44" strokeOpacity="0.3" strokeWidth="14" strokeLinecap="round" />
                    <path d={counterpartFlow} stroke="#00783A" strokeWidth="1.4" strokeDasharray="2 12" strokeLinecap="round" className="dgf-tracer" />
                </g>
                <g fontFamily={font}>
                    {INSTRUMENTS.map((f) => (
                        <text key={f.label} x="700" y={f.y - f.w / 2 - 6} fontSize="13.5" {...halo}>
                            <tspan fontWeight="700" fill="#202733">
                                {f.label}
                            </tspan>
                            <tspan fill="#5B6474"> · {f.sub} </tspan>
                            <tspan fontSize="11.5" fontWeight="650" letterSpacing="1" fill="#A85300">
                                {' '}
                                {f.tags}
                            </tspan>
                        </text>
                    ))}
                </g>

                {/* Agreements → programmes → project sites */}
                <g fill="none" strokeLinecap="round">
                    {PROGRAMMES.map((pr, i) => (
                        <path key={pr.key} d={arc(HUB, pr.at, i === 2 ? 30 : -30)} stroke="#DC7000" strokeOpacity="0.7" strokeWidth="3.2" />
                    ))}
                    {PROGRAMMES.map((pr, i) => (
                        <path key={pr.key} d={arc(HUB, pr.at, i === 2 ? 30 : -30)} stroke="#FFFFFF" strokeWidth="1.6" strokeDasharray="2 14" className="dgf-tracer" />
                    ))}
                    {PROGRAMMES.filter((pr) => pr.counterpart).map((pr) => (
                        <path key={pr.key} d={arc(HUB, pr.at, 62)} stroke="#009A44" strokeOpacity="0.6" strokeWidth="1.6" strokeDasharray="5 5" />
                    ))}
                    {SITES.map((s) => {
                        const pr = PROGRAMMES.find((p) => p.key === s.prog)!;
                        return <path key={s.name} d={arc(pr.at, [s.x, s.y], 18)} stroke="#DC7000" strokeOpacity="0.45" strokeWidth="1.3" />;
                    })}
                </g>

                {/* Project sites with execution progress */}
                {SITES.map((s) => (
                    <g key={s.name} transform={`translate(${s.x} ${s.y})`}>
                        <circle r="11" fill="#FFFFFF" stroke="#EADFD1" strokeWidth="2.4" />
                        <circle r="11" fill="none" stroke="#F47F00" strokeWidth="2.4" strokeDasharray={`${s.p * RING} ${RING}`} transform="rotate(-90)" strokeLinecap="round" />
                        <path d="M0 -5L5 0L0 5L-5 0Z" fill="#F47F00" />
                        <text x={s.side === 'right' ? 17 : -17} y="4.5" textAnchor={s.side === 'right' ? 'start' : 'end'} fontFamily={font} fontSize="13" fontWeight="600" fill="#3A4150" {...halo}>
                            {s.name}
                        </text>
                    </g>
                ))}

                {/* Programme nodes */}
                {PROGRAMMES.map((pr) => {
                    const half = pr.name.length * 3.9 + 26;
                    return (
                        <g key={pr.key} transform={`translate(${pr.at[0]} ${pr.at[1]})`} fontFamily={font}>
                            <rect x={-half} y="-15" width={half * 2} height="30" rx="15" fill="#FFFFFF" stroke="#DC7000" strokeWidth="1.4" />
                            <rect x={-half + 9} y="-6" width="12" height="12" rx="3" fill="#F47F00" />
                            <text x={-half + 28} y="4.5" fontSize="12.5" fontWeight="700" fill="#202733">
                                {pr.name}
                            </text>
                        </g>
                    );
                })}

                {/* Abidjan: financing agreements concluded and tracked */}
                <g transform={`translate(${HUB[0]} ${HUB[1]})`} fontFamily={font}>
                    <circle r="36" fill="#F47F00" fillOpacity="0.1" />
                    <circle r="22" fill="#FFFFFF" stroke="#F47F00" strokeWidth="2.2" />
                    <circle r="9" fill="#F47F00" />
                    <text x="32" y="-20" fontFamily={serif} fontSize="20" fontWeight="600" fill="#202733" {...halo}>
                        Abidjan
                    </text>
                    <text x="32" y="-3" fontSize="12" fontWeight="650" letterSpacing="0.4" fill="#A85300" {...halo}>
                        Conventions de financement
                    </text>
                    {/* agreement sheets: loan, grant, co-financing */}
                    {['Prêt', 'Don', 'Cofi.'].map((label, k) => (
                        <g key={label} transform={`translate(${34 + k * 40} 8)`}>
                            <path d="M0 0H20L26 6V32H0Z" fill="#FFFFFF" stroke="#DC7000" strokeWidth="1.2" />
                            <path d="M20 0V6H26" fill="none" stroke="#DC7000" strokeWidth="1.2" />
                            <path d="M5 13H20M5 18H20M5 23H14" stroke="#E3C9A8" strokeWidth="1.2" />
                            <text x="13" y="46" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#5B6474">
                                {label}
                            </text>
                        </g>
                    ))}
                </g>

                {/* National budget: State counterpart */}
                <g transform="translate(1356 754)" fontFamily={font}>
                    <rect width="122" height="40" rx="7" fill="#FFFFFF" stroke="#9BD0B0" />
                    <rect x="10" y="12" width="16" height="16" rx="3" fill="#EAF6EF" stroke="#009A44" />
                    <path d="M14 20h8M18 16v8" stroke="#00783A" strokeWidth="1.6" strokeLinecap="round" />
                    <text x="34" y="18" fontSize="11.5" fontWeight="700" fill="#202733">
                        Budget de l’État
                    </text>
                    <text x="34" y="31" fontSize="10.5" fill="#00783A">
                        contrepartie
                    </text>
                </g>

                {/* Disbursements: planned vs realised, FCFA equivalent */}
                <g transform="translate(1000 800)" fontFamily={font}>
                    <text x="0" y="-8" fontSize="11.5" fontWeight="700" letterSpacing="1.2" fill="#8A5A2B" {...halo}>
                        DÉCAISSEMENTS · PRÉVU / RÉALISÉ · FCFA
                    </text>
                    <line x1="0" x2="250" y1="72" y2="72" stroke="#D9C7B0" />
                    {QUARTERS.map((v, k) => (
                        <g key={k} transform={`translate(${k * 31} 0)`}>
                            <rect x="2" y={72 - Math.min(v + 0.12, 1) * 62} width="20" height={Math.min(v + 0.12, 1) * 62} rx="3" fill="#FFFCF8" stroke="#DC7000" strokeDasharray="3 3" />
                            <rect x="5" y={72 - v * 62} width="14" height={v * 62} rx="2" fill="#F47F00" fillOpacity={0.5 + k * 0.06} />
                        </g>
                    ))}
                </g>

                {/* Monitoring panel + legend */}
                <g transform="translate(1250 34)" fontFamily={font}>
                    <rect width="210" height="196" rx="9" fill="#FFFFFF" fillOpacity="0.94" stroke="#EADFD1" />
                    <text x="14" y="24" fontSize="11" fontWeight="700" letterSpacing="1.2" fill="#8A5A2B">
                        SUIVI DE L’EXÉCUTION
                    </text>
                    <line x1="22" x2="188" y1="46" y2="46" stroke="#EADFD1" strokeWidth="2" />
                    <line x1="22" x2="132" y1="46" y2="46" stroke="#F47F00" strokeWidth="2" />
                    {['Signature', 'Vigueur', 'Exécution', 'Clôture'].map((label, k) => (
                        <g key={label} transform={`translate(${22 + k * 55.3} 46)`}>
                            <circle r="5" fill={k < 3 ? '#F47F00' : '#FFFFFF'} stroke={k < 3 ? '#F47F00' : '#D9C7B0'} strokeWidth="1.6" />
                            <text y="18" textAnchor="middle" fontSize="9.5" fill="#5B6474">
                                {label}
                            </text>
                        </g>
                    ))}
                    {(
                        [
                            ['Exécution physique', 0.62],
                            ['Recommandations', 0.74],
                        ] as const
                    ).map(([label, share], k) => (
                        <g key={label} transform={`translate(14 ${88 + k * 24})`}>
                            <text fontSize="10.5" fill="#3A4150">
                                {label}
                            </text>
                            <rect y="5" width="182" height="5" rx="2.5" fill="#F1ECE4" />
                            <rect y="5" width={182 * share} height="5" rx="2.5" fill="#F47F00" />
                        </g>
                    ))}
                    <line x1="14" x2="196" y1="136" y2="136" stroke="#F1ECE4" />
                    <g transform="translate(22 152)" fontSize="10.5" fill="#3A4150">
                        <circle r="6" fill="#FFFFFF" stroke="#F47F00" strokeWidth="2" />
                        <text x="12" y="3.5">Projet · avancement</text>
                        <line x1="-6" x2="6" y1="20" y2="20" stroke="#DC7000" strokeWidth="2.5" />
                        <text x="12" y="23.5">Financement</text>
                        <line x1="96" x2="108" y1="20" y2="20" stroke="#009A44" strokeWidth="2" strokeDasharray="4 3" />
                        <text x="114" y="23.5">Contrepartie</text>
                    </g>
                </g>
            </g>
        </svg>
    );
}
