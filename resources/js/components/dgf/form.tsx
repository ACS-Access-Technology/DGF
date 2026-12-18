import { CountUp } from '@/components/dgf/count-up';
import { cn } from '@/lib/utils';
import { Check, LoaderCircle, type LucideIcon } from 'lucide-react';
import { type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, useId } from 'react';

/* Shared form vocabulary for every module: labelled fields, buttons (15 px radius), tabs, avatars, stat tiles. */

const control =
    'h-10 w-full rounded-xl border border-[#E3E1DC] bg-[#FAF9F6] px-3 text-sm text-dgf-ink outline-none transition-[border-color,box-shadow] placeholder:text-dgf-muted/70 focus:border-dgf-orange focus:bg-white focus:ring-4 focus:ring-dgf-orange/15 aria-[invalid=true]:border-dgf-danger';

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: (id: string) => ReactNode; className?: string }) {
    const id = useId();
    return (
        <div className={cn('grid gap-1.5', className)}>
            <label htmlFor={id} className="text-[0.78rem] font-semibold text-[#4A5363]">
                {label}
            </label>
            {children(id)}
            {hint && !error && <p className="text-xs text-dgf-muted">{hint}</p>}
            {error && <p className="text-xs font-medium text-dgf-danger">{error}</p>}
        </div>
    );
}

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
    return <input {...props} className={cn(control, className)} />;
}

export function SelectInput({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
    return (
        <select {...props} className={cn(control, 'pr-8', className)}>
            {children}
        </select>
    );
}

type Variant = 'primary' | 'secondary' | 'green' | 'danger' | 'ghost';
const variants: Record<Variant, string> = {
    primary: 'bg-[#E98735] text-[#273142] shadow-[0_6px_16px_-10px_rgba(201,104,30,0.8)] hover:bg-[#F19A50]',
    secondary: 'border border-[#E8E7E3] bg-white text-dgf-ink hover:border-dgf-orange',
    green: 'bg-[#27865B] text-white hover:bg-[#1F6E4A]',
    danger: 'border border-[#F5B4AE] bg-[#FDECEA] text-dgf-danger hover:bg-[#FBDAD6]',
    ghost: 'text-[#9C5118] hover:bg-dgf-orange-wash',
};

export function Btn({ variant = 'primary', busy, icon: Icon, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean; icon?: LucideIcon }) {
    return (
        <button {...props} disabled={busy || props.disabled} className={cn('inline-flex h-10 items-center justify-center gap-2 px-4 text-sm font-semibold transition disabled:opacity-60', variants[variant], className)}>
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : Icon && <Icon className="size-4" />}
            {children}
        </button>
    );
}

/** Class string for links that look like buttons (keeps the button radius via .dgf-btn). */
export const btnLink = (variant: Variant = 'primary') => cn('dgf-btn inline-flex h-10 items-center justify-center gap-2 px-4 text-sm font-semibold transition', variants[variant]);

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { key: T; label: string; icon?: LucideIcon; count?: number }[]; value: T; onChange: (key: T) => void; label: string }) {
    return (
        <div role="tablist" aria-label={label} className="flex gap-1.5 overflow-x-auto min-[1600px]:flex-wrap min-[1600px]:overflow-visible">
            {tabs.map(({ key, label: text, icon: Icon, count }) => (
                <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={value === key}
                    onClick={() => onChange(key)}
                    className={cn(
                        'inline-flex shrink-0 items-center gap-2 rounded-[5px] px-3.5 py-2 text-[0.84rem] font-semibold whitespace-nowrap ring-1 transition-colors ring-inset focus-visible:ring-2 focus-visible:ring-[#27865B] focus-visible:outline-none',
                        value === key
                            ? 'dgf-selected ring-transparent'
                            : 'bg-white text-[#5F6B7C] ring-[#DFE2E7] hover:text-[#1F6E4A] dark:bg-white/5 dark:text-white/80 dark:ring-white/10 dark:hover:bg-white/10',
                    )}
                >
                    {Icon && <Icon className="size-4" />}
                    {text}
                    {count !== undefined && (
                        <span className={cn('rounded-[3px] px-1.5 text-[0.7rem] font-bold', value === key ? 'bg-white/25 text-white' : 'bg-[#F1F2F4] text-[#273142] dark:bg-white/10 dark:text-white')}>{count}</span>
                    )}
                </button>
            ))}
        </div>
    );
}

/**
 * Filter toggle used on every list. Inactive: white chip with a visible border that warms on hover, so it reads as a
 * control; active: solid orange with a check. `activeClass` lets a filter carry its own colour (e.g. alert severity).
 */
export function FilterChip({
    active,
    onClick,
    children,
    count,
    icon: Icon,
    activeClass,
    idleClass,
    className,
}: {
    active: boolean;
    onClick: () => void;
    children: ReactNode;
    count?: number;
    icon?: LucideIcon;
    activeClass?: string;
    idleClass?: string;
    className?: string;
}) {
    return (
        <button
            type="button"
            aria-pressed={active}
            onClick={onClick}
            className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full! border px-3.5 text-[0.8rem] font-semibold whitespace-nowrap transition-[background-color,border-color,box-shadow,transform] duration-150 focus-visible:ring-4 focus-visible:ring-[#E98735]/30 focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100',
                active
                    ? (activeClass ?? 'border-[#E98735] bg-[#E98735] text-[#273142] shadow-[0_6px_14px_-8px_rgba(201,104,30,0.9)]')
                    : (idleClass ??
                          'text-dgf-ink border-[#D9D4CC] bg-white shadow-[0_1px_2px_rgba(39,49,66,0.06)] hover:border-[#E98735] hover:bg-[#FFF6ED] hover:shadow-[0_4px_10px_-6px_rgba(201,104,30,0.6)] dark:border-white/20 dark:bg-white/5 dark:hover:bg-white/10'),
                className,
            )}
        >
            {active ? <Check className="size-3.5" aria-hidden /> : Icon && <Icon className="size-3.5" aria-hidden />}
            {children}
            {count !== undefined && (
                <span className={cn('dgf-num rounded-full px-1.5 text-[0.7rem]', active ? 'bg-white/70 text-[#273142]' : 'bg-[#F1EFEA] text-dgf-muted dark:bg-white/10')}>
                    {count}
                </span>
            )}
        </button>
    );
}

export function Initials({ name, tone = 'orange', className }: { name: string; tone?: 'orange' | 'green' | 'ink'; className?: string }) {
    const text = name
        .replace(/\(.*?\)/g, '')
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
    return (
        <span
            aria-hidden
            className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                tone === 'green' ? 'bg-[#27865B] text-white' : tone === 'ink' ? 'bg-[#E9EBEF] text-[#273142]' : 'bg-[#F19A50] text-[#273142]',
                className,
            )}
        >
            {text}
        </span>
    );
}

/** Compact stat tile with an icon chip; used on module overviews. */

export function StatTile({ icon: Icon, label, value, note, tone = 'orange' }: { icon: LucideIcon; label: string; value: ReactNode; note?: ReactNode; tone?: 'orange' | 'green' | 'ink' | 'alert' }) {
    const chip = {
        orange: 'dgf-ico dgf-ico-orange',
        green: 'dgf-ico',
        ink: 'bg-[#EEF0F3] text-[#4A5363]',
        alert: 'bg-[#FDECEA] text-[#B42318]',
    }[tone];
    return (
        <div className="dgf-panel flex min-w-0 items-center gap-3.5 p-4">
            <span aria-hidden className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', chip)}>
                <Icon className="size-5" />
            </span>
            <div className="min-w-0">
                <p className="text-[0.8rem] font-semibold break-words text-dgf-muted">{label}</p>
                <p className="dgf-num text-[1.45rem] leading-tight font-extrabold tracking-[-0.02em] break-words text-dgf-ink"><CountUp value={value} /></p>
                {note && <p className="text-xs break-words text-dgf-muted">{note}</p>}
            </div>
        </div>
    );
}
