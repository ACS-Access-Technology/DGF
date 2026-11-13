import { LIFECYCLE, money, moneyShort, pct, statusLabel, statusTone } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { type ReactNode } from 'react';

/* ------------------------------------------------------------------ Page frame */

export function PageHead({ eyebrow, title, meta, actions }: { eyebrow?: string; title: string; meta?: ReactNode; actions?: ReactNode }) {
    return (
        <div className="flex flex-col gap-3 border-b border-dgf-rule pb-5 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
                {eyebrow && <p className="dgf-eyebrow mb-2">{eyebrow}</p>}
                <h1 className="dgf-title">{title}</h1>
                {meta && <div className="mt-1.5 text-sm text-dgf-muted">{meta}</div>}
            </div>
            {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
    );
}

export function Section({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
    return (
        <section className={cn('dgf-panel flex min-w-0 flex-col', className)}>
            <header className="flex items-baseline justify-between gap-3 border-b border-dgf-rule px-4 py-3">
                <h2 className="dgf-eyebrow text-dgf-ink">{title}</h2>
                {aside && <div className="text-xs text-dgf-muted">{aside}</div>}
            </header>
            <div className="min-w-0 flex-1 p-4">{children}</div>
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

/* ------------------------------------------------------------------ Lifecycle thread (signature element) */

/**
 * The eight CDC statuses on one thread. Portfolio mode: each node carries a count and links to the filtered list.
 * Project mode: nodes before `current` are passed, `current` is sealed in orange.
 * Suspendu and Prorogé are branch states drawn below the main line.
 */
export function LifecycleThread({ counts, current, hrefFor }: { counts?: Record<string, number>; current?: string; hrefFor?: (status: string) => string }) {
    const main = LIFECYCLE.filter((s) => s.key !== 'suspendu' && s.key !== 'proroge');
    const branch = LIFECYCLE.filter((s) => s.key === 'suspendu' || s.key === 'proroge');
    const order = main.map((s) => s.key as string);
    const reached = current ? Math.max(order.indexOf(current === 'suspendu' || current === 'proroge' ? 'en_execution' : current), 0) : -1;

    const node = (s: (typeof LIFECYCLE)[number], i: number, isBranch = false) => {
        const count = counts?.[s.key] ?? 0;
        const isCurrent = current === s.key;
        const passed = !isBranch && current !== undefined && i <= reached;
        const body = (
            <>
                <span
                    aria-hidden
                    className={cn(
                        'relative z-10 flex size-3.5 items-center justify-center rounded-full border-2 bg-white transition-colors',
                        isCurrent ? 'border-dgf-orange bg-dgf-orange' : passed ? 'border-dgf-orange' : counts && count > 0 ? 'border-dgf-ink' : 'border-dgf-stone',
                        isBranch && s.key === 'suspendu' && (isCurrent || count > 0) && 'border-dgf-danger',
                        isBranch && s.key === 'suspendu' && isCurrent && 'bg-dgf-danger',
                    )}
                />
                {counts && <span className={cn('dgf-num mt-2 font-serif text-xl leading-none font-semibold', count ? 'text-dgf-ink' : 'text-dgf-stone')}>{count}</span>}
                <span className={cn('mt-1 text-center text-[0.68rem] leading-tight font-medium', isCurrent ? 'text-dgf-orange-ink' : 'text-dgf-muted')}>{s.short}</span>
            </>
        );
        const cls = 'group flex min-w-0 flex-1 flex-col items-center rounded px-0.5 pb-1 outline-offset-4';
        return hrefFor && counts ? (
            <Link key={s.key} href={hrefFor(s.key)} className={cn(cls, 'hover:[&>span:first-child]:border-dgf-orange')} aria-label={`${s.label} : ${count} projet(s)`}>
                {body}
            </Link>
        ) : (
            <div key={s.key} className={cls} aria-current={isCurrent ? 'step' : undefined}>
                {body}
            </div>
        );
    };

    const progress = current ? (reached / (main.length - 1)) * 100 : 0;
    return (
        <div className="w-full">
            <div className="relative flex">
                <span aria-hidden className="absolute top-[6px] right-[6%] left-[6%] h-0.5 bg-dgf-line" />
                {current && <span aria-hidden className="absolute top-[6px] left-[6%] h-0.5 bg-dgf-orange" style={{ width: `${progress * 0.88}%` }} />}
                {main.map((s, i) => node(s, i))}
            </div>
            <div className="mt-3 flex justify-center gap-6 border-t border-dashed border-dgf-rule pt-3">
                <span className="self-center text-[0.68rem] text-dgf-muted">Hors trajectoire</span>
                {branch.map((s) => (
                    <div key={s.key} className="w-24">
                        {node(s, -1, true)}
                    </div>
                ))}
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ Ledger strip (replaces KPI cards) */

export type LedgerItem = { label: string; value: ReactNode; unit?: string; note?: ReactNode; href?: string };

export function LedgerStrip({ items }: { items: LedgerItem[] }) {
    return (
        <dl className="dgf-panel grid grid-cols-2 divide-dgf-rule md:grid-cols-[repeat(var(--n),minmax(0,1fr))] md:divide-x" style={{ ['--n' as string]: items.length }}>
            {items.map((item, i) => {
                const inner = (
                    <>
                        <dt className="text-[0.7rem] font-medium tracking-wide text-dgf-muted uppercase">{item.label}</dt>
                        <dd className="mt-1.5 flex items-baseline gap-1">
                            <span className="dgf-num font-serif text-[1.7rem] leading-none font-semibold text-dgf-ink">{item.value}</span>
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
        { key: 'd', w: d, cls: 'bg-dgf-orange-deep', label: 'Décaissé', value: disbursed },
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
                        <div className="mt-1 h-1.5 rounded-sm bg-dgf-rule">
                            <div className="h-full rounded-sm bg-dgf-orange-deep transition-[width] duration-500" style={{ width: `${Math.max(width, 0.5)}%` }} />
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
                            className={cn('rounded-t-[3px] transition-colors', i === last ? 'bg-dgf-orange' : 'bg-dgf-orange-deep/75 group-hover:bg-dgf-orange-deep')}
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
