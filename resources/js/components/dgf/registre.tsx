import { LIFECYCLE, money, moneyShort, pct, statusLabel, statusTone } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { type LucideIcon } from 'lucide-react';
import { type ReactNode } from 'react';

/* ------------------------------------------------------------------ Page frame */

export function PageHead({ eyebrow, title, meta, actions, icon: Icon }: { eyebrow?: string; title: string; meta?: ReactNode; actions?: ReactNode; icon?: LucideIcon }) {
    return (
        <div className="dgf-hero relative overflow-hidden rounded-3xl px-6 pt-6 pb-10 text-white shadow-[0_24px_48px_-28px_rgba(110,50,10,0.9)] md:px-8 md:pt-7">
            <span aria-hidden className="absolute -top-24 -right-10 size-72 rounded-full bg-white/10" />
            <span aria-hidden className="absolute top-10 right-56 size-28 rounded-full bg-white/[0.07]" />
            <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                    {Icon && (
                        <span aria-hidden className="mt-1 hidden size-14 shrink-0 items-center justify-center rounded-2xl bg-white/18 text-white ring-1 ring-white/30 sm:flex">
                            <Icon className="size-7" />
                        </span>
                    )}
                    <div className="min-w-0">
                    {eyebrow && (
                        <p className="inline-flex items-center gap-2 rounded-full bg-[#00783A] px-3 py-1 text-[0.7rem] font-semibold tracking-[0.1em] text-white uppercase shadow-sm">
                            <span aria-hidden className="size-1.5 rounded-full bg-white" />
                            {eyebrow}
                        </p>
                    )}
                    <h1 className="mt-3 font-serif text-[1.9rem] leading-tight font-bold tracking-tight [text-shadow:0_2px_14px_rgba(70,30,0,0.35)]">{title}</h1>
                    {meta && <div className="mt-1.5 text-sm font-medium text-white/95">{meta}</div>}
                    </div>
                </div>
                {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
            </div>
            {/* green wave with a white thread, as on the entry screen */}
            <svg viewBox="0 0 1200 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-7 w-full" aria-hidden focusable="false">
                <path d="M0 18 C 200 0, 420 36, 640 20 S 1000 2, 1200 16 V40 H0 Z" fill="#00843D" />
                <path d="M0 12 C 200 -6, 420 30, 640 14 S 1000 -4, 1200 10" fill="none" stroke="#FFFFFF" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
            </svg>
        </div>
    );
}

export function Section({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
    return (
        <section className={cn('dgf-panel flex min-w-0 flex-col', className)}>
            <header className="flex items-baseline justify-between gap-3 border-b border-[#F4ECE1] px-5 py-3.5">
                <h2 className="dgf-eyebrow text-dgf-ink">{title}</h2>
                {aside && <div className="text-xs text-dgf-muted">{aside}</div>}
            </header>
            <div className="min-w-0 flex-1 p-5">{children}</div>
        </section>
    );
}

export function Empty({ children }: { children: ReactNode }) {
    return <p className="rounded border border-dashed border-dgf-stone px-4 py-6 text-center text-sm text-dgf-muted">{children}</p>;
}

export function DemoNotice() {
    return (
        <p className="text-xs text-dgf-muted">
            <span className="mr-1.5 rounded-sm bg-dgf-warn-soft px-1.5 py-0.5 font-semibold text-dgf-warn">Démonstration</span>
            Données entièrement fictives. Aucun chiffre n’est un chiffre réel de la DGF.
        </p>
    );
}

/* ------------------------------------------------------------------ Status */

const toneClass = {
    neutral: 'bg-[#f3f1ec] text-dgf-muted',
    progress: 'bg-dgf-orange-wash text-dgf-orange-ink ring-1 ring-dgf-orange-soft',
    active: 'bg-dgf-orange-soft text-dgf-orange-ink',
    warn: 'bg-dgf-warn-soft text-dgf-warn',
    danger: 'bg-dgf-danger-soft text-dgf-danger',
    done: 'bg-dgf-green-soft text-dgf-green-ink',
} as const;

export function StatusPill({ status, className }: { status: string; className?: string }) {
    const tone = statusTone(status);
    return (
        <span className={cn('inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-[0.72rem] font-semibold whitespace-nowrap', toneClass[tone], className)}>
            <span aria-hidden className={cn('size-1.5 rounded-full', tone === 'done' ? 'bg-dgf-green' : tone === 'danger' ? 'bg-dgf-danger' : tone === 'warn' ? 'bg-dgf-warn' : tone === 'neutral' ? 'bg-dgf-stone' : 'bg-dgf-orange')} />
            {statusLabel(status)}
        </span>
    );
}

export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: keyof typeof toneClass }) {
    return <span className={cn('inline-flex rounded-sm px-1.5 py-0.5 text-[0.7rem] font-semibold', toneClass[tone])}>{children}</span>;
}

/* ------------------------------------------------------------------ Lifecycle pipeline (signature element) */

// Main path and branch states follow config/dgf.php `transitions` (proposal noted as Q7: the CDC lists statuses only).
const STAGE_STYLE: Record<string, string> = {
    en_maturation: 'from-[#FFF4E8] to-[#FFE6CC]',
    signe: 'from-[#FFE6CC] to-[#FFD6AA]',
    en_vigueur: 'from-[#FFD2A0] to-[#FDBB74]',
    en_execution: 'from-[#FBAE5C] to-[#F39A45]',
    en_cloture: 'from-[#DDF1E4] to-[#C2E6CF]',
    cloture: 'from-[#A9DCBD] to-[#86CDA3]',
};

/**
 * Portfolio mode (`counts`): chevron pipeline with counts and share, branch states hanging off « En exécution ».
 * Project mode (`current`): same pipeline, passed stages filled, current stage sealed, others muted.
 */
export function LifecycleThread({ counts, current, hrefFor }: { counts?: Record<string, number>; current?: string; hrefFor?: (status: string) => string }) {
    const main = LIFECYCLE.filter((s) => s.key !== 'suspendu' && s.key !== 'proroge');
    const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0;
    const order = main.map((s) => s.key as string);
    const reached = current ? order.indexOf(current === 'suspendu' || current === 'proroge' ? 'en_execution' : current) : -1;

    const Stage = ({ s, i }: { s: (typeof LIFECYCLE)[number]; i: number }) => {
        const count = counts?.[s.key] ?? 0;
        const isCurrent = current === s.key || (i === reached && current !== undefined);
        const muted = counts ? count === 0 : i > reached;
        const clip = i === 0 ? 'polygon(0 0, calc(100% - 16px) 0, 100% 50%, calc(100% - 16px) 100%, 0 100%)' : 'polygon(0 0, calc(100% - 16px) 0, 100% 50%, calc(100% - 16px) 100%, 0 100%, 16px 50%)';
        const body = (
            <div
                className={cn('relative flex h-[76px] flex-col justify-center bg-gradient-to-br pr-5 transition-[filter,opacity]', i === 0 ? 'pl-4' : 'pl-7', STAGE_STYLE[s.key], muted && 'opacity-55 saturate-50', isCurrent && 'ring-0 brightness-[1.02]')}
                style={{ clipPath: clip }}
            >
                {counts ? (
                    <>
                        <span className="dgf-num font-serif text-[1.65rem] leading-none font-bold text-[#1f1409]">{count}</span>
                        <span className="mt-1 truncate text-[0.72rem] font-semibold text-[#2b1d10]">{s.short}</span>
                        <span className="text-[0.65rem] text-[#4a3018]">{total ? pct((count / total) * 100) : '—'}</span>
                    </>
                ) : (
                    <span className={cn('text-[0.78rem] font-semibold', isCurrent ? 'text-[#1f1409]' : 'text-[#4a3018]')}>{s.short}</span>
                )}
            </div>
        );
        return hrefFor && counts ? (
            <Link href={hrefFor(s.key)} className="min-w-0 flex-1 hover:brightness-105" aria-label={`${s.label} : ${count} projet(s)`}>
                {body}
            </Link>
        ) : (
            <div className="min-w-0 flex-1" aria-current={isCurrent ? 'step' : undefined}>
                {body}
            </div>
        );
    };

    const branch = [
        { key: 'suspendu', label: 'Suspendu', hint: 'retour en exécution', cls: 'border-[#F5B4AE] bg-[#FDECEA] text-dgf-danger', dot: 'bg-dgf-danger' },
        { key: 'proroge', label: 'Prorogé', hint: 'exécution ou clôture', cls: 'border-[#EBD38A] bg-dgf-warn-soft text-dgf-warn', dot: 'bg-[#C9A227]' },
    ];

    return (
        <div className="w-full overflow-x-auto pb-1">
            <div className="min-w-[640px]">
                <div className="flex gap-1">
                    {main.map((s, i) => (
                        <Stage key={s.key} s={s} i={i} />
                    ))}
                </div>
                {/* branch states hang off « En exécution » (4th stage) */}
                <div className="grid grid-cols-6 gap-1">
                    <div className="col-span-3" />
                    <div className="col-span-3 flex items-start gap-3 pt-0">
                        <svg aria-hidden viewBox="0 0 40 46" className="ml-[7%] h-11 w-9 shrink-0 text-[#D9C3A5]">
                            <path d="M6 0 V30 Q6 40 16 40 H38" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" />
                            <path d="M32 35 L38 40 L32 45" fill="none" stroke="currentColor" strokeWidth="2" />
                        </svg>
                        <div className="mt-6 flex flex-wrap gap-2">
                            {branch.map((b) => {
                                const count = counts?.[b.key] ?? 0;
                                const active = current === b.key;
                                const inner = (
                                    <span className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold', b.cls, counts && !count && 'opacity-55', current && !active && 'opacity-45')}>
                                        <span aria-hidden className={cn('size-2 rounded-full', b.dot)} />
                                        {b.label}
                                        {counts && <span className="dgf-num rounded-full bg-white/80 px-1.5 text-dgf-ink">{count}</span>}
                                        <span className="font-normal opacity-80">↺ {b.hint}</span>
                                    </span>
                                );
                                return hrefFor && counts ? (
                                    <Link key={b.key} href={hrefFor(b.key)} className="hover:brightness-95">
                                        {inner}
                                    </Link>
                                ) : (
                                    <span key={b.key}>{inner}</span>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ Ledger strip (replaces KPI cards) */

export type LedgerItem = { label: string; value: ReactNode; unit?: string; note?: ReactNode; href?: string; tone?: 'orange' | 'green' | 'alert' };

export function LedgerStrip({ items }: { items: LedgerItem[] }) {
    return (
        <dl className="dgf-panel grid grid-cols-2 divide-dgf-rule md:grid-cols-[repeat(var(--n),minmax(0,1fr))] md:divide-x" style={{ ['--n' as string]: items.length }}>
            {items.map((item, i) => {
                const inner = (
                    <>
                        <dt className="flex items-center gap-2 text-[0.7rem] font-semibold tracking-wide text-dgf-muted uppercase">
                            <span
                                aria-hidden
                                className={cn(
                                    'h-4 w-1.5 rounded-full bg-gradient-to-b',
                                    item.tone === 'green' ? 'from-[#1DB866] to-[#00783A]' : item.tone === 'alert' ? 'from-[#F97066] to-[#B42318]' : 'from-[#FF9F33] to-[#C25B00]',
                                )}
                            />
                            {item.label}
                        </dt>
                        <dd className="mt-1.5 flex items-baseline gap-1">
                            <span className={cn('dgf-num font-serif text-[1.8rem] leading-none font-bold', item.tone === 'green' ? 'text-[#00783A]' : item.tone === 'alert' ? 'text-dgf-danger' : 'text-[#9A4600]')}>{item.value}</span>
                            {item.unit && <span className="text-xs font-medium text-dgf-muted">{item.unit}</span>}
                        </dd>
                        {item.note && <dd className="mt-1.5 text-xs text-dgf-muted">{item.note}</dd>}
                    </>
                );
                const cls = cn('block px-4 py-3.5', i >= 2 && 'border-t border-dgf-rule md:border-t-0', i % 2 === 1 && 'border-l border-dgf-rule md:border-l-0');
                return item.href ? (
                    <Link key={item.label} href={item.href} className={cn(cls, 'transition-colors hover:bg-dgf-orange-wash')}>
                        {inner}
                    </Link>
                ) : (
                    <div key={item.label} className={cls}>
                        {inner}
                    </div>
                );
            })}
        </dl>
    );
}

/* ------------------------------------------------------------------ Financial execution bar */

/**
 * Part-to-whole of one financing envelope, one hue: disbursed (deep orange), committed not yet disbursed (light orange),
 * remaining (stone). Segments are separated by a 2px gap and every segment is labelled in text below (never color alone).
 */
export function ExecutionBar({ ceiling, disbursed, committed, compact = false }: { ceiling: number; disbursed: number; committed: number; compact?: boolean }) {
    const safe = ceiling > 0 ? ceiling : 1;
    const d = Math.min(disbursed / safe, 1);
    const c = Math.max(Math.min(committed / safe, 1) - d, 0);
    const r = Math.max(1 - d - c, 0);
    const segments = [
        { key: 'd', w: d, cls: 'bg-gradient-to-r from-[#C25B00] to-[#F47F00]', label: 'Décaissé', value: disbursed },
        { key: 'c', w: c, cls: 'bg-dgf-orange-light', label: 'Engagé non décaissé', value: Math.max(committed - disbursed, 0) },
        { key: 'r', w: r, cls: 'bg-dgf-stone/60', label: 'Reste à décaisser', value: Math.max(ceiling - disbursed, 0) },
    ];
    return (
        <div>
            <div className={cn('flex w-full gap-0.5 overflow-hidden rounded-sm', compact ? 'h-1.5' : 'h-3')} role="img" aria-label={`Décaissé ${pct(d * 100)} de l’enveloppe`}>
                {segments.map((s) => s.w > 0 && <span key={s.key} className={cn('h-full first:rounded-l-sm last:rounded-r-sm', s.cls)} style={{ width: `${s.w * 100}%` }} title={`${s.label} : ${money(s.value)}`} />)}
            </div>
            {!compact && (
                <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                    {segments.map((s) => (
                        <li key={s.key} className="flex items-center gap-1.5 text-dgf-muted">
                            <span aria-hidden className={cn('size-2.5 rounded-[2px]', s.cls)} />
                            {s.label}
                            <span className="dgf-num font-semibold text-dgf-ink">{moneyShort(s.value)}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ Ranked bars (single series) */

export type RankedRow = { key: string | number; label: string; sub?: string; value: number; display: string; href?: string; share?: number };

/** Single-series horizontal bars, direct-labelled; the bar shows `share` (0-1) if given, else value relative to max. */
export function RankedBars({ rows, empty = 'Aucune donnée.' }: { rows: RankedRow[]; empty?: string }) {
    if (!rows.length) return <Empty>{empty}</Empty>;
    const max = Math.max(...rows.map((r) => r.value), 1);
    return (
        <ul className="flex flex-col gap-2.5">
            {rows.map((row) => {
                const width = (row.share ?? row.value / max) * 100;
                const content = (
                    <>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="min-w-0 truncate text-dgf-ink">
                                {row.label}
                                {row.sub && <span className="ml-1.5 text-xs text-dgf-muted">{row.sub}</span>}
                            </span>
                            <span className="dgf-num shrink-0 text-xs font-semibold text-dgf-ink">{row.display}</span>
                        </div>
                        <div className="mt-1 h-2 rounded-full bg-[#F4ECE1]">
                            <div className="h-full rounded-full bg-gradient-to-r from-[#C25B00] via-[#F47F00] to-[#FF9F33] transition-[width] duration-500" style={{ width: `${Math.max(width, 0.5)}%` }} />
                        </div>
                    </>
                );
                return (
                    <li key={row.key}>
                        {row.href ? (
                            <Link href={row.href} className="block rounded px-1 py-0.5 -mx-1 hover:bg-dgf-orange-wash" title={`${row.label} : ${row.display}`}>
                                {content}
                            </Link>
                        ) : (
                            content
                        )}
                    </li>
                );
            })}
        </ul>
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
                            className={cn('rounded-t-md bg-gradient-to-t transition-[filter]', i === last ? 'from-[#C25B00] to-[#FF9F33]' : 'from-[#C25B00]/80 to-[#F47F00]/80 group-hover:brightness-110')}
                            style={{ height: `${Math.max((p.value / max) * 100, 1)}%` }}
                        />
                        <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded bg-dgf-ink px-2 py-1 text-[0.7rem] whitespace-nowrap text-white group-hover:block">
                            {p.label} · {money(p.value)}
                        </span>
                    </div>
                ))}
            </div>
            <div className="mt-1.5 flex justify-between border-t border-dgf-line pt-1 text-[0.68rem] text-dgf-muted">
                <span>{points[0].label}</span>
                <span>{points[last].label}</span>
            </div>
        </div>
    );
}
