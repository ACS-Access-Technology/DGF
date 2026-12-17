import markup from '@/components/dgf/globe-markup.svg?raw';
import { money, moneyShort, pct, statusLabel, statusTone } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { type LucideIcon } from 'lucide-react';
import { type ReactNode } from 'react';

/* ------------------------------------------------------------------ Page frame */

/**
 * Page header of the static mock-up (entete-page): title on the left, actions on the right, and the spinning
 * globe between them (dgf.css .globe: 96 px, 9 px from the top, 250 px from the right, not clickable).
 */
export function PageHead({
    eyebrow,
    title,
    meta,
    actions,
    globe,
    icon: Icon,
}: {
    eyebrow?: string;
    title: string;
    meta?: ReactNode;
    actions?: ReactNode;
    /** replaces the still globe (e.g. GlobeAction: the globe turns and carries a call to action) */
    globe?: ReactNode;
    icon?: LucideIcon;
}) {
    return (
        <div className="dgf-hero relative overflow-hidden rounded-[6px] text-[#273142] shadow-[0_1px_2px_rgba(23,30,42,0.08),0_10px_24px_-14px_rgba(201,104,30,0.6)]">
            <div className="relative z-[1] flex flex-col gap-3 px-5 pt-3 pb-7 md:flex-row md:items-center md:px-6">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                    {Icon && (
                        <span aria-hidden className="hidden size-11 shrink-0 items-center justify-center rounded-[5px] bg-white/30 text-white ring-1 ring-white/40 sm:flex">
                            <Icon className="size-5" />
                        </span>
                    )}
                    <div className="min-w-0">
                        {eyebrow && (
                            <p className="mb-1 inline-flex max-w-full items-center rounded-[3px] bg-[#27865B] px-2.5 py-0.5 text-[0.7rem] font-semibold break-words text-white">
                                {eyebrow}
                            </p>
                        )}
                        {/* owner request of 01/12/2026: module titles in white on the orange band; the shadow lifts the contrast */}
                        <h1 className="text-[1.5rem] leading-tight font-bold tracking-[-0.01em] break-words text-white [text-shadow:0_1px_2px_rgba(110,45,0,0.45)]">{title}</h1>
                        {meta && <div className="mt-0.5 text-sm font-medium break-words text-white [text-shadow:0_1px_2px_rgba(110,45,0,0.45)]">{meta}</div>}
                    </div>
                </div>
                <span aria-hidden className="pointer-events-none mx-auto size-20 shrink-0 overflow-hidden max-[640px]:hidden md:mx-0 [&_svg]:size-full">
                    {globe ?? <span className="block size-full" dangerouslySetInnerHTML={{ __html: markup }} />}
                </span>
                {actions && <div className="flex shrink-0 flex-wrap items-center gap-3 md:justify-end">{actions}</div>}
            </div>
            {/* green ground with a white thread */}
            <svg viewBox="0 0 1200 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-5 w-full" aria-hidden focusable="false">
                <path d="M0 18 C 200 0, 420 36, 640 20 S 1000 2, 1200 16 V40 H0 Z" fill="#27865B" />
                <path d="M0 12 C 200 -6, 420 30, 640 14 S 1000 -4, 1200 10" fill="none" stroke="#FFFFFF" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
            </svg>
        </div>
    );
}

/** KPI progress bar (owner request of 02/12/2026): what is done in green, what is committed on top in light green. */
export function MeterBar({ value, extra, label }: { value: number | null; extra?: number | null; label: string }) {
    const done = Math.min(Math.max(value ?? 0, 0), 100);
    const more = Math.min(Math.max((extra ?? 0) - done, 0), 100 - done);
    return (
        <div className="mt-2.5">
            <div className="flex h-2 overflow-hidden rounded-full bg-[#E6E9E7] dark:bg-white/10" role="img" aria-label={`${label} : ${value === null ? 'non calculable' : `${Math.round(done)} %`}`}>
                <span className="h-full bg-[#27865B]" style={{ width: `${done}%` }} />
                {more > 0 && <span className="h-full bg-[#9CCFB4] dark:bg-[#27865B]/50" style={{ width: `${more}%` }} />}
            </div>
            {extra !== undefined && (
                <p className="text-dgf-muted mt-1.5 flex gap-4 text-[0.7rem]">
                    <span className="inline-flex items-center gap-1.5">
                        <i className="size-2 rounded-full bg-[#27865B]" /> décaissé
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <i className="size-2 rounded-full bg-[#9CCFB4]" /> engagé
                    </span>
                </p>
            )}
        </div>
    );
}

export function Section({ title, aside, children, className, id, fill = false }: { title: string; aside?: ReactNode; children: ReactNode; className?: string; id?: string; fill?: boolean }) {
    return (
        <section id={id} className={cn('dgf-panel flex min-w-0 flex-col', className)}>
            <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[#EFEEEA] px-4 py-2.5 dark:border-white/10">
                <h2 className="dgf-eyebrow text-dgf-ink">{title}</h2>
                {aside && <div className="text-dgf-muted text-xs">{aside}</div>}
            </header>
            <div className={cn('min-w-0 px-4 py-3', fill && 'flex min-h-0 flex-1 flex-col')}>{children}</div>
        </section>
    );
}

export function Empty({ children, className }: { children: ReactNode; className?: string }) {
    return <p className={cn('border-dgf-stone text-dgf-muted rounded border border-dashed px-4 py-6 text-center text-sm', className)}>{children}</p>;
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
        <div className="flex h-full min-h-36 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 items-end gap-1" role="img" aria-label="Décaissements mensuels en contre-valeur FCFA">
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
