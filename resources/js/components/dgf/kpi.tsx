import { pct } from '@/lib/dgf';
import { CountUp } from '@/components/dgf/count-up';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { type ReactNode, useId } from 'react';

/** KPI card: tinted white card, icon chip, big figure, optional side visual (ring) and footer visual. Orange / green / alert tints only. */
const TONE = {
    orange: { card: 'from-[#FFF1E3] via-white to-white ring-[#F2D3B4] hover:ring-[#E98735]', chip: 'bg-gradient-to-br from-[#F19A50] to-[#E98735] text-[#273142] shadow-[0_8px_16px_-8px_rgba(233,135,53,0.9)]', value: 'text-[#273142]' },
    green: { card: 'from-[#E9F5EE] via-white to-white ring-[#CFE6D9] hover:ring-[#27865B]', chip: 'bg-gradient-to-br from-[#3E9A6E] to-[#27865B] text-white shadow-[0_8px_16px_-8px_rgba(39,134,91,0.9)]', value: 'text-[#273142]' },
    alert: { card: 'from-[#FFEDEA] via-white to-white ring-[#F5C2BC] hover:ring-[#B42318]', chip: 'bg-gradient-to-br from-[#F97066] to-[#B42318] text-white shadow-[0_8px_16px_-8px_rgba(180,35,24,0.8)]', value: 'text-[#B42318]' },
};

export function Kpi({ icon: Icon, tone, label, value, unit, note, aside, href, children }: { icon: LucideIcon; tone: keyof typeof TONE; label: string; value: ReactNode; unit?: string; note?: ReactNode; aside?: ReactNode; href?: string; children?: ReactNode }) {
    const t = TONE[tone];
    const body = (
        <>
            <div className="flex items-center gap-2.5">
                <span aria-hidden className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', t.chip)}>
                    <Icon className="size-[1.1rem]" />
                </span>
                <span className="min-w-0 flex-1 text-[0.78rem] leading-tight font-semibold text-[#3A4354] dark:text-white/80">{label}</span>
                {href && <ArrowUpRight aria-hidden className="size-4 shrink-0 text-dgf-muted transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                    <p className="flex flex-wrap items-baseline gap-1">
                        <span className={cn('dgf-num font-serif text-[1.85rem] leading-none font-bold whitespace-nowrap xl:text-[1.55rem] 2xl:text-[1.85rem] dark:text-white', t.value)}><CountUp value={value} /></span>
                        {unit && <span className="text-xs font-semibold text-dgf-muted">{unit}</span>}
                    </p>
                    {note && <p className="mt-1 text-xs break-words text-dgf-muted">{note}</p>}
                </div>
                {aside}
            </div>
            {children && <div className="mt-auto pt-3">{children}</div>}
        </>
    );
    const cls = cn(
        'group flex min-w-0 flex-col rounded-3xl bg-gradient-to-br p-4 shadow-[0_12px_30px_-22px_rgba(120,60,0,0.5)] ring-1 transition duration-200 hover:-translate-y-1 dark:from-white/8 dark:via-white/4 dark:to-white/4 dark:ring-white/10',
        t.card,
    );
    return href ? (
        <Link href={href} className={cls}>
            {body}
        </Link>
    ) : (
        <div className={cls}>{body}</div>
    );
}

/** Small progress ring (0–100). */
export function Ring({ value, color }: { value: number | null; color: string }) {
    const v = value === null ? 0 : Math.max(0, Math.min(value, 100));
    const c = 2 * Math.PI * 22;
    return (
        <svg viewBox="0 0 56 56" className="size-14 shrink-0 xl:size-12 2xl:size-14" role="img" aria-label={value === null ? 'non disponible' : pct(value)}>
            <circle cx="28" cy="28" r="22" fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="6" />
            {value !== null && <circle cx="28" cy="28" r="22" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 28 28)" />}
            <text x="28" y="29" textAnchor="middle" dominantBaseline="middle" fontSize="12" fontWeight="700" fill="currentColor">
                {value === null ? '—' : <CountUp svg value={`${Math.round(v)}%`} />}
            </text>
        </svg>
    );
}

/** Area sparkline of a short series (green). */
export function Spark({ points, from, to }: { points: number[]; from?: string; to?: string }) {
    const id = useId();
    if (points.length < 2) return null;
    const max = Math.max(...points, 1);
    const x = (i: number) => (i / (points.length - 1)) * 196 + 2;
    const y = (v: number) => 30 - (v / max) * 26;
    const line = points.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join(' ');
    return (
        <div>
            <svg viewBox="0 0 200 34" preserveAspectRatio="none" className="h-9 w-full" role="img" aria-label="Décaissements des derniers mois">
                <defs>
                    <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0" stopColor="#27865B" stopOpacity="0.3" />
                        <stop offset="1" stopColor="#27865B" stopOpacity="0" />
                    </linearGradient>
                </defs>
                <path d={`${line} L198 34 L2 34 Z`} fill={`url(#${id})`} />
                <path d={line} fill="none" stroke="#27865B" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <p className="flex justify-between gap-2 text-[0.62rem] whitespace-nowrap text-dgf-muted">
                <span>{from}</span>
                <span className="xl:hidden 2xl:inline">décaissements / mois</span>
                <span>{to}</span>
            </p>
        </div>
    );
}
