import { cn } from '@/lib/utils';
import { CircleAlert, Info, OctagonAlert, TriangleAlert, type LucideIcon } from 'lucide-react';

export type Level = 'critique' | 'haute' | 'moyenne' | 'info';
export type AttentionItem = { level: Level; kind: string; title: string; detail: string | null; date: string | null; responsible: string | null; projectId: number; code: string; project: string; href: string };

/**
 * Priority display, colour scaled to severity: critical in solid red, high in solid orange, medium in amber,
 * information neutral. `card` tints the whole alert so a critical one cannot pass for a plain white card.
 * Text label and icon always present (never colour alone). Contrast: white on #B42318 6.6:1, #273142 on #E98735 5.6:1,
 * #273142 on #F2C94C 8.6:1.
 */
export const LEVEL: Record<Level, { label: string; icon: LucideIcon; badge: string; bar: string; card: string; chip: string }> = {
    critique: {
        label: 'Critique',
        icon: OctagonAlert,
        badge: 'bg-[#B42318] text-white',
        bar: 'bg-[#B42318]',
        card: 'border-[#EFA49C] bg-[#FDECEA] dark:border-[#B42318]/60 dark:bg-[#B42318]/15',
        chip: 'border-[#B42318] bg-[#B42318] text-white shadow-[0_6px_14px_-8px_rgba(180,35,24,0.9)]',
    },
    haute: {
        label: 'Haute',
        icon: TriangleAlert,
        badge: 'bg-[#E98735] text-[#273142]',
        bar: 'bg-[#E98735]',
        card: 'border-[#F3C08F] bg-[#FFF1E5] dark:border-[#E98735]/50 dark:bg-[#E98735]/12',
        chip: 'border-[#E98735] bg-[#E98735] text-[#273142] shadow-[0_6px_14px_-8px_rgba(201,104,30,0.9)]',
    },
    moyenne: {
        label: 'Moyenne',
        icon: CircleAlert,
        badge: 'bg-[#F2C94C] text-[#273142]',
        bar: 'bg-[#E0B21F]',
        card: 'border-[#EDD98A] bg-[#FDF6DC] dark:border-[#E0B21F]/40 dark:bg-[#E0B21F]/10',
        chip: 'border-[#E0B21F] bg-[#F2C94C] text-[#273142]',
    },
    info: {
        label: 'Information',
        icon: Info,
        badge: 'bg-[#E9EBEF] text-[#4A5363] dark:bg-white/10 dark:text-[#C9CED6]',
        bar: 'bg-dgf-stone',
        card: 'border-dgf-line bg-white dark:bg-white/[0.03]',
        chip: 'border-[#4A5363] bg-[#4A5363] text-white',
    },
};

export function LevelBadge({ level, className }: { level: Level | null; className?: string }) {
    if (!level) return <span className={cn('text-dgf-muted text-xs', className)}>—</span>;
    const Icon = LEVEL[level].icon;
    return (
        <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.72rem] font-bold whitespace-nowrap', LEVEL[level].badge, className)}>
            <Icon className="size-3.5" aria-hidden />
            {LEVEL[level].label}
        </span>
    );
}
