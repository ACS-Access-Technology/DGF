import { useId } from 'react';

/**
 * Schematic public-project financing model used as the entry-screen backdrop.
 * Sources → Conventions → Programmes et projets → Engagements / décaissements → Résultats.
 * Purely illustrative: abstract categories, no amounts, no real donor or project names.
 * viewBox 1600×900; the centre (≈ x 560–1040) is left calm for the floating form.
 */

// Paper-coloured halo behind labels so ribbons never cut through text.
const halo = { stroke: '#FFFCF8', strokeWidth: 5, strokeLinejoin: 'round' as const, paintOrder: 'stroke' as const };

type Flow = { from: [number, number]; to: [number, number]; w: number; tone?: 'orange' | 'green' | 'sand' };

const SOURCES = [
    { y: 115, h: 150, label: 'Partenaires multilatéraux' },
    { y: 330, h: 110, label: 'Partenaires bilatéraux' },
    { y: 505, h: 75, label: 'Fonds spéciaux' },
    { y: 660, h: 100, label: 'Contrepartie de l’État', green: true },
];
const AGREEMENTS = [
    { y: 150, h: 175, label: 'Prêts' },
    { y: 385, h: 95, label: 'Dons' },
    { y: 535, h: 85, label: 'Cofinancements' },
    { y: 690, h: 75, label: 'Contrepartie', green: true },
];
const PROJECTS = [
    { y: 140, h: 120, label: 'Infrastructures' },
    { y: 330, h: 150, label: 'Services sociaux' },
    { y: 545, h: 110, label: 'Production' },
    { y: 715, h: 60, label: 'Numérique' },
];

// Stage 1 → 2 (x 112 → 440) and stage 2 → 3 (x 450 → 1222). Widths are proportions of the drawing, not data.
const FLOWS: Flow[] = [
    { from: [112, 165], to: [440, 195], w: 92 },
    { from: [112, 238], to: [440, 552], w: 46, tone: 'sand' },
    { from: [112, 352], to: [440, 280], w: 52 },
    { from: [112, 408], to: [440, 418], w: 58 },
    { from: [112, 525], to: [440, 455], w: 32, tone: 'sand' },
    { from: [112, 560], to: [440, 592], w: 36 },
    { from: [112, 710], to: [440, 727], w: 66, tone: 'green' },
    { from: [450, 192], to: [1222, 182], w: 84 },
    { from: [450, 287], to: [1222, 360], w: 72 },
    { from: [450, 410], to: [1222, 418], w: 54 },
    { from: [450, 458], to: [1222, 580], w: 36, tone: 'sand' },
    { from: [450, 560], to: [1222, 622], w: 46 },
    { from: [450, 600], to: [1222, 238], w: 26, tone: 'sand' },
    { from: [450, 712], to: [1222, 745], w: 44, tone: 'green' },
    { from: [450, 750], to: [1222, 462], w: 20, tone: 'green' },
];

const curve = ([x1, y1]: [number, number], [x2, y2]: [number, number]) => {
    const mid = (x1 + x2) / 2;
    return `M${x1} ${y1} C${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`;
};

// Disbursement panel: planned (outline) vs realised (filled) per quarter; heights are decorative.
const QUARTERS = [
    [0.55, 0.42],
    [0.7, 0.6],
    [0.82, 0.66],
    [0.9, 0.81],
    [0.76, 0.7],
    [0.95, 0.74],
];

export function FinancingBackdrop() {
    // Unique gradient ids: several instances can coexist (one may be display:none, which breaks shared url(#id) refs).
    const uid = useId().replace(/:/g, '');
    const ref = (name: string) => `url(#${uid}-${name})`;
    return (
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden focusable="false">
            <defs>
                <pattern id={`${uid}-grid`} width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M40 0H0V40" fill="none" stroke="#EADFD1" strokeWidth="0.6" />
                </pattern>
                <linearGradient id={`${uid}-flow-orange`} x1="0" x2="1">
                    <stop offset="0" stopColor="#F47F00" stopOpacity="0.42" />
                    <stop offset="0.5" stopColor="#F47F00" stopOpacity="0.16" />
                    <stop offset="1" stopColor="#F47F00" stopOpacity="0.34" />
                </linearGradient>
                <linearGradient id={`${uid}-flow-sand`} x1="0" x2="1">
                    <stop offset="0" stopColor="#F9B66B" stopOpacity="0.4" />
                    <stop offset="1" stopColor="#F9B66B" stopOpacity="0.22" />
                </linearGradient>
                <linearGradient id={`${uid}-flow-green`} x1="0" x2="1">
                    <stop offset="0" stopColor="#009A44" stopOpacity="0.3" />
                    <stop offset="0.5" stopColor="#009A44" stopOpacity="0.1" />
                    <stop offset="1" stopColor="#009A44" stopOpacity="0.24" />
                </linearGradient>
            </defs>

            <rect width="1600" height="900" fill="#FFFCF8" />
            <rect width="1600" height="900" fill={ref('grid')} opacity="0.7" />

            {/* Safe area: artwork scaled into x≈190–1440 so 16:10 and 4:3 crops keep every stage, and clear of the header */}
            <g transform="translate(800 478) scale(0.86) translate(-800 -450)">

            {/* Stage headings */}
            <g fontFamily="Public Sans Variable, sans-serif" fontSize="14" fontWeight="650" letterSpacing="1.6" fill="#8A5A2B" {...halo}>
                <text x="96" y="78">SOURCES</text>
                <text x="450" y="78" textAnchor="end">CONVENTIONS</text>
                <text x="1234" y="78" textAnchor="end">PROJETS</text>
                <text x="1300" y="78">DÉCAISSEMENTS</text>
                <text x="1300" y="560">RÉSULTATS</text>
            </g>
            <g stroke="#E3C9A8" strokeWidth="1">
                <line x1="96" y1="92" x2="230" y2="92" />
                <line x1="330" y1="92" x2="450" y2="92" />
                <line x1="1110" y1="92" x2="1234" y2="92" />
                <line x1="1300" y1="92" x2="1500" y2="92" />
                <line x1="1300" y1="574" x2="1500" y2="574" />
            </g>

            {/* Sankey ribbons */}
            <g fill="none">
                {FLOWS.map((flow, i) => (
                    <path key={i} d={curve(flow.from, flow.to)} stroke={ref(`flow-${flow.tone ?? 'orange'}`)} strokeWidth={flow.w} />
                ))}
            </g>
            {/* Moving tracer lines: the flow of funds (disabled by prefers-reduced-motion in app.css) */}
            <g fill="none" stroke="#DC7000" strokeWidth="1.4" strokeLinecap="round" opacity="0.55">
                {FLOWS.filter((_, i) => i % 2 === 0).map((flow, i) => (
                    <path key={i} d={curve(flow.from, flow.to)} strokeDasharray="2 18" className="dgf-tracer" style={{ animationDelay: `${i * -1.3}s` }} />
                ))}
            </g>

            {/* Nodes */}
            {SOURCES.map((n) => (
                <g key={n.label}>
                    <rect x="100" y={n.y} width="12" height={n.h} rx="3" fill={n.green ? '#009A44' : '#F47F00'} />
                    <text x="122" y={n.y + 16} fontFamily="Public Sans Variable, sans-serif" fontSize="16" fontWeight="600" fill="#202733" {...halo}>
                        {n.label}
                    </text>
                </g>
            ))}
            {AGREEMENTS.map((n) => (
                <g key={n.label}>
                    <rect x="440" y={n.y} width="10" height={n.h} rx="3" fill={n.green ? '#00783A' : '#DC7000'} />
                    {/* agreement as a document: folded corner and text lines */}
                    <g transform={`translate(402 ${n.y + 6})`} opacity="0.95">
                        <path d="M0 0H18L24 6V30H0Z" fill="#FFFFFF" stroke={n.green ? '#00783A' : '#DC7000'} strokeWidth="1.2" />
                        <path d="M18 0V6H24" fill="none" stroke={n.green ? '#00783A' : '#DC7000'} strokeWidth="1.2" />
                        <path d="M5 13H19M5 18H19M5 23H14" stroke="#C9B9A5" strokeWidth="1.2" />
                    </g>
                    <text x="394" y={n.y + 25} textAnchor="end" fontFamily="Public Sans Variable, sans-serif" fontSize="16" fontWeight="600" fill="#202733" {...halo}>
                        {n.label}
                    </text>
                </g>
            ))}
            {PROJECTS.map((n, i) => (
                <g key={n.label}>
                    <rect x="1222" y={n.y} width="12" height={n.h} rx="3" fill="#F47F00" />
                    <text x="1210" y={n.y + 16} textAnchor="end" fontFamily="Public Sans Variable, sans-serif" fontSize="16" fontWeight="600" fill="#202733" {...halo}>
                        {n.label}
                    </text>
                    {/* project dots: one programme groups several projects */}
                    {Array.from({ length: 3 + (i % 2) }).map((_, k) => (
                        <circle key={k} cx={1210 - k * 14} cy={n.y + 32} r="4" fill={k === 0 ? '#F47F00' : '#FFFFFF'} stroke="#DC7000" strokeWidth="1.2" />
                    ))}
                    <path d={`M1234 ${n.y + n.h / 2} C1268 ${n.y + n.h / 2}, 1268 ${250 + i * 70}, 1300 ${250 + i * 70}`} fill="none" stroke="#F47F00" strokeOpacity="0.28" strokeWidth={Math.max(6, n.h / 7)} />
                </g>
            ))}

            {/* Disbursement panel: planned vs realised by quarter */}
            <g transform="translate(1312 130)">
                <rect x="-12" y="-20" width="214" height="390" rx="8" fill="#FFFFFF" fillOpacity="0.82" stroke="#EADFD1" />
                {[0, 1, 2, 3].map((k) => (
                    <line key={k} x1="0" x2="190" y1={k * 75 + 20} y2={k * 75 + 20} stroke="#F1ECE4" />
                ))}
                {QUARTERS.map(([planned, done], k) => (
                    <g key={k} transform={`translate(${8 + k * 30} 0)`}>
                        <rect x="0" y={245 - planned * 225} width="22" height={planned * 225} rx="3" fill="none" stroke="#DC7000" strokeWidth="1.2" strokeDasharray="3 3" />
                        <rect x="3" y={245 - done * 225} width="16" height={done * 225} rx="2" fill="#F47F00" fillOpacity={0.55 + k * 0.07} />
                    </g>
                ))}
                <line x1="0" x2="190" y1="245" y2="245" stroke="#C9B9A5" />
                <path d="M8 190 C45 170, 70 150, 100 120 S 160 60, 188 48" fill="none" stroke="#202733" strokeOpacity="0.5" strokeWidth="1.4" strokeDasharray="5 4" />
                <g fontFamily="Public Sans Variable, sans-serif" fontSize="12" fill="#687386">
                    <rect x="0" y="282" width="12" height="12" rx="2" fill="none" stroke="#DC7000" strokeDasharray="3 2" />
                    <text x="20" y="292">Prévu PTBA</text>
                    <rect x="106" y="282" width="12" height="12" rx="2" fill="#F47F00" fillOpacity="0.8" />
                    <text x="124" y="292">Décaissé</text>
                    <line x1="0" x2="14" y1="322" y2="322" stroke="#202733" strokeOpacity="0.5" strokeDasharray="5 4" strokeWidth="1.4" />
                    <text x="20" y="326">Rythme cumulé</text>
                </g>
            </g>

            {/* Results: indicator progress toward target, green check when reached */}
            <g transform="translate(1300 600)" fontFamily="Public Sans Variable, sans-serif" fontSize="15" fill="#202733">
                {[
                    ['Cadre logique', 1],
                    ['Recommandations', 0.72],
                    ['Exécution physique', 0.58],
                ].map(([label, share], k) => (
                    <g key={label as string} transform={`translate(0 ${k * 58})`}>
                        <text x="0" y="14" fontWeight="600">
                            {label}
                        </text>
                        <rect x="0" y="26" width="176" height="6" rx="3" fill="#F1ECE4" />
                        <rect x="0" y="26" width={176 * (share as number)} height="6" rx="3" fill={share === 1 ? '#009A44' : '#F47F00'} fillOpacity="0.85" />
                        {share === 1 ? (
                            <g transform="translate(194 29)">
                                <circle r="9" fill="#EAF6EF" stroke="#009A44" />
                                <path d="M-4 0 L-1 3 L4 -3" fill="none" stroke="#00783A" strokeWidth="1.8" strokeLinecap="round" />
                            </g>
                        ) : (
                            <circle cx="194" cy="29" r="9" fill="#FFFFFF" stroke="#E3C9A8" />
                        )}
                    </g>
                ))}
            </g>
            </g>
        </svg>
    );
}
