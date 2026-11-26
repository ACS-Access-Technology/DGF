import { money, moneyShort, pct, statusLabel, statusTone } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { type LucideIcon } from 'lucide-react';
import { type ReactNode } from 'react';

/* ------------------------------------------------------------------ Page frame */

/**
 * Page header shared by every module. Its quiet backdrop is drawn from the subject itself, public-project financing:
 * planned versus disbursed amounts by period, the cumulative disbursement curve and a disbursement-rate gauge.
 * Purely decorative: no figure, no name.
 */
export function PageHead({
    eyebrow,
    title,
    meta,
    actions,
    icon: Icon,
}: {
    eyebrow?: string;
    title: string;
    meta?: ReactNode;
    actions?: ReactNode;
    icon?: LucideIcon;
}) {
    return (
        <>
            <div className="dgf-hero relative overflow-hidden rounded-3xl text-[#273142] shadow-[0_18px_36px_-26px_rgba(201,104,30,0.8)]">
                <HeroBackdrop />
                <div className="relative flex flex-col gap-3 px-6 pt-5 pb-10 md:flex-row md:items-end md:justify-between md:px-7">
                    <div className="flex min-w-0 items-start gap-4">
                        {Icon && (
                            <span
                                aria-hidden
                                className="mt-1 hidden size-12 shrink-0 items-center justify-center rounded-2xl bg-white/55 text-[#273142] shadow-sm ring-1 ring-white/60 sm:flex"
                            >
                                <Icon className="size-6" />
                            </span>
                        )}
                        <div className="min-w-0">
                            {eyebrow && (
                                <p className="inline-flex max-w-full items-center gap-2 rounded-full bg-[#27865B] px-3 py-1 text-[0.68rem] font-semibold tracking-[0.08em] break-words text-white uppercase">
                                    <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-white" />
                                    {eyebrow}
                                </p>
                            )}
                            <h1 className="mt-2 font-serif text-[1.75rem] leading-tight font-bold tracking-tight break-words md:text-[2rem]">
                                {title}
                            </h1>
                            {meta && <div className="mt-1 text-sm font-medium break-words text-[#273142]">{meta}</div>}
                        </div>
                    </div>
                </div>
                {/* green ground with a white thread */}
                <svg
                    viewBox="0 0 1200 40"
                    preserveAspectRatio="none"
                    className="absolute inset-x-0 bottom-0 h-6 w-full"
                    aria-hidden
                    focusable="false"
                >
                    <path d="M0 18 C 200 0, 420 36, 640 20 S 1000 2, 1200 16 V40 H0 Z" fill="#3E9A6E" />
                    <path
                        d="M0 12 C 200 -6, 420 30, 640 14 S 1000 -4, 1200 10"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="2.5"
                        vectorEffect="non-scaling-stroke"
                    />
                </svg>
            </div>
            {/* Actions sit under the band, right-aligned, never inside it (owner request of 26/11/2026); white controls get an outline on the white page. */}
            {actions && (
                <div className="-mt-1 flex flex-wrap items-center justify-end gap-2 [&>a]:ring-1 [&>a]:ring-[#E8E7E3] dark:[&>a]:ring-white/15 [&>label]:ring-1 [&>label]:ring-[#E8E7E3] dark:[&>label]:ring-white/15">
                    {actions}
                </div>
            )}
        </>
    );
}

/** Abstract disbursement chart: planned (outline) and disbursed (filled) bars, cumulative curve, rate gauge. Illustrative shapes only. */
function HeroBackdrop() {
    const planned = [52, 70, 64, 88, 96, 110, 104, 126];
    const disbursed = [40, 58, 60, 66, 84, 80, 98, 92];
    const base = 172;
    const x = (i: number) => 260 + i * 46;
    let sum = 0;
    const total = disbursed.reduce((a, v) => a + v, 0);
    const curve = disbursed.map((v, i) => {
        sum += v;
        return [x(i) + 13, base - 18 - (sum / total) * 128] as const;
    });
    const path = curve.map(([cx, cy], i) => `${i ? 'L' : 'M'}${cx} ${cy}`).join(' ');
    const r = 34;
    const arc = 2 * Math.PI * r;
    return (
        <svg
            aria-hidden
            focusable="false"
            className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[48%] max-w-[620px] md:block"
            viewBox="0 0 780 210"
            preserveAspectRatio="xMaxYMid meet"
        >
            <defs>
                <linearGradient id="hero-fade" x1="236" x2="756" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#fff" stopOpacity="0" />
                    <stop offset="0.3" stopColor="#fff" stopOpacity="0.6" />
                    <stop offset="1" stopColor="#fff" stopOpacity="1" />
                </linearGradient>
                <mask id="hero-mask">
                    <rect x="236" width="520" height="210" fill="url(#hero-fade)" />
                </mask>
            </defs>
            <g mask="url(#hero-mask)">
                {[60, 100, 140].map((y) => (
                    <line key={y} x1={240} x2={640} y1={y} y2={y} stroke="#FFFFFF" strokeOpacity="0.25" strokeDasharray="2 6" />
                ))}
                <line x1={240} x2={640} y1={base} y2={base} stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.5" />
                {planned.map((v, i) => (
                    <g key={i}>
                        <rect
                            x={x(i)}
                            y={base - v}
                            width={26}
                            height={v}
                            rx={4}
                            fill="none"
                            stroke="#FFFFFF"
                            strokeOpacity="0.75"
                            strokeWidth="1.5"
                            strokeDasharray="3 3"
                        />
                        <rect x={x(i) + 4} y={base - disbursed[i]} width={18} height={disbursed[i]} rx={3} fill="#FFFFFF" fillOpacity="0.7" />
                    </g>
                ))}
                <path d={path} fill="none" stroke="#27865B" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
                {curve.map(([cx, cy], i) => (
                    <circle key={i} cx={cx} cy={cy} r={i === curve.length - 1 ? 5 : 3.2} fill="#FFFFFF" stroke="#27865B" strokeWidth="2" />
                ))}
                <g transform="translate(712 96)">
                    <circle r={r} fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="10" />
                    <circle
                        r={r}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="10"
                        strokeLinecap="round"
                        strokeDasharray={`${arc * 0.68} ${arc}`}
                        transform="rotate(-90)"
                    />
                    <text y={-2} textAnchor="middle" fill="#273142" fillOpacity="0.75" fontSize="15" fontWeight="800" fontFamily="inherit">
                        F CFA
                    </text>
                    <text
                        y={13}
                        textAnchor="middle"
                        fill="#273142"
                        fillOpacity="0.6"
                        fontSize="7.5"
                        fontWeight="700"
                        letterSpacing="0.8"
                        fontFamily="inherit"
                    >
                        DÉCAISSÉ
                    </text>
                </g>
            </g>
        </svg>
    );
}

export function Section({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
    return (
        <section className={cn('dgf-panel flex min-w-0 flex-col', className)}>
            <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-[#F1EFEA] px-5 py-3.5">
                <h2 className="dgf-eyebrow text-dgf-ink">{title}</h2>
                {aside && <div className="text-dgf-muted text-xs">{aside}</div>}
            </header>
            <div className="min-w-0 flex-1 p-5">{children}</div>
        </section>
    );
}

export function Empty({ children }: { children: ReactNode }) {
    return <p className="border-dgf-stone text-dgf-muted rounded border border-dashed px-4 py-6 text-center text-sm">{children}</p>;
}

/* ------------------------------------------------------------------ Status */

const toneClass = {
    neutral: 'bg-[#F1EFEA] text-dgf-muted',
    progress: 'bg-dgf-orange-wash text-dgf-orange-ink ring-1 ring-dgf-orange-soft',
    active: 'bg-dgf-orange-soft text-dgf-orange-ink',
    warn: 'bg-dgf-warn-soft text-dgf-warn',
    danger: 'bg-dgf-danger-soft text-dgf-danger',
    done: 'bg-dgf-green-soft text-dgf-green-ink',
} as const;

export function StatusPill({ status, className }: { status: string; className?: string }) {
    const tone = statusTone(status);
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-[0.72rem] font-semibold whitespace-nowrap',
                toneClass[tone],
                className,
            )}
        >
            <span
                aria-hidden
                className={cn(
                    'size-1.5 rounded-full',
                    tone === 'done'
                        ? 'bg-dgf-green'
                        : tone === 'danger'
                          ? 'bg-dgf-danger'
                          : tone === 'warn'
                            ? 'bg-dgf-warn'
                            : tone === 'neutral'
                              ? 'bg-dgf-stone'
                              : 'bg-dgf-orange',
                )}
            />
            {statusLabel(status)}
        </span>
    );
}

/* ------------------------------------------------------------------ Financial execution bar */

/**
 * Part-to-whole of one financing envelope, one hue: disbursed (deep orange), committed not yet disbursed (light orange),
 * remaining (stone). Segments are separated by a 2px gap and every segment is labelled in text below (never color alone).
 */
export function ExecutionBar({
    ceiling,
    disbursed,
    committed,
    compact = false,
}: {
    ceiling: number;
    disbursed: number;
    committed: number;
    compact?: boolean;
}) {
    const safe = ceiling > 0 ? ceiling : 1;
    const d = Math.min(disbursed / safe, 1);
    const c = Math.max(Math.min(committed / safe, 1) - d, 0);
    const r = Math.max(1 - d - c, 0);
    const segments = [
        { key: 'd', w: d, cls: 'bg-gradient-to-r from-[#D9772A] to-[#E98735]', label: 'Décaissé', value: disbursed },
        { key: 'c', w: c, cls: 'bg-dgf-orange-light', label: 'Engagé non décaissé', value: Math.max(committed - disbursed, 0) },
        { key: 'r', w: r, cls: 'bg-dgf-stone/60', label: 'Reste à décaisser', value: Math.max(ceiling - disbursed, 0) },
    ];
    return (
        <div>
            <div
                className={cn('flex w-full gap-0.5 overflow-hidden rounded-sm', compact ? 'h-1.5' : 'h-3')}
                role="img"
                aria-label={`Décaissé ${pct(d * 100)} de l’enveloppe`}
            >
                {segments.map(
                    (s) =>
                        s.w > 0 && (
                            <span
                                key={s.key}
                                className={cn('h-full first:rounded-l-sm last:rounded-r-sm', s.cls)}
                                style={{ width: `${s.w * 100}%` }}
                                title={`${s.label} : ${money(s.value)}`}
                            />
                        ),
                )}
            </div>
            {!compact && (
                <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                    {segments.map((s) => (
                        <li key={s.key} className="text-dgf-muted flex items-center gap-1.5">
                            <span aria-hidden className={cn('size-2.5 rounded-[2px]', s.cls)} />
                            {s.label}
                            <span className="dgf-num text-dgf-ink font-semibold">{moneyShort(s.value)}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ Monthly columns (single series, time) */

export function MonthlyColumns({ points }: { points: { period: string; label: string; value: number }[] }) {
    if (!points.length) return <Empty>Aucun décaissement sur la période.</Empty>;
    const max = Math.max(...points.map((p) => p.value), 1);
    const last = points.length - 1;
    return (
        <div>
            <div className="flex h-36 items-end gap-1" role="img" aria-label="Décaissements mensuels en contre-valeur FCFA">
                {points.map((p, i) => (
                    <div key={p.period} className="group relative flex h-full flex-1 flex-col justify-end">
                        <div
                            className={cn(
                                'rounded-t-md bg-gradient-to-t transition-[filter]',
                                i === last ? 'from-[#D9772A] to-[#E98735]' : 'from-[#D9772A]/80 to-[#E98735]/80 group-hover:brightness-110',
                            )}
                            style={{ height: `${Math.max((p.value / max) * 100, 1)}%` }}
                        />
                        <span className="bg-dgf-ink pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded px-2 py-1 text-[0.7rem] whitespace-nowrap text-white group-hover:block">
                            {p.label} · {money(p.value)}
                        </span>
                    </div>
                ))}
            </div>
            <div className="border-dgf-line text-dgf-muted mt-1.5 flex justify-between border-t pt-1 text-[0.68rem]">
                <span>{points[0].label}</span>
                <span>{points[last].label}</span>
            </div>
        </div>
    );
}

export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: keyof typeof toneClass }) {
    return <span className={cn('inline-flex rounded-sm px-1.5 py-0.5 text-[0.7rem] font-semibold', toneClass[tone])}>{children}</span>;
}
