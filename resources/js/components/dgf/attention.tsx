import { cn } from '@/lib/utils';

export type Level = 'critique' | 'haute' | 'moyenne' | 'info';
export type AttentionItem = { level: Level; kind: string; title: string; detail: string | null; date: string | null; responsible: string | null; projectId: number; code: string; project: string; href: string };

/** Priority display: critical in red, high in orange, medium in amber, information neutral. Text label always present (never colour alone). */
export const LEVEL: Record<Level, { label: string; badge: string; bar: string }> = {
    critique: { label: 'Critique', badge: 'bg-dgf-danger-soft text-dgf-danger ring-1 ring-dgf-danger/30', bar: 'bg-dgf-danger' },
    haute: { label: 'Haute', badge: 'bg-dgf-orange-soft text-dgf-orange-ink ring-1 ring-dgf-orange/30', bar: 'bg-dgf-orange' },
    moyenne: { label: 'Moyenne', badge: 'bg-dgf-warn-soft text-dgf-warn', bar: 'bg-dgf-warn/60' },
    info: { label: 'Information', badge: 'bg-[#F1EFEA] text-dgf-muted dark:bg-white/10', bar: 'bg-dgf-stone' },
};

export function LevelBadge({ level, className }: { level: Level | null; className?: string }) {
    if (!level) return <span className={cn('text-xs text-dgf-muted', className)}>—</span>;
    return <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap', LEVEL[level].badge, className)}>{LEVEL[level].label}</span>;
}
