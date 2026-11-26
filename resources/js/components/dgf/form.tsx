import { CountUp } from '@/components/dgf/count-up';
import { cn } from '@/lib/utils';
import { LoaderCircle, type LucideIcon } from 'lucide-react';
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

/** Class string for links that look like buttons (keeps the 15 px radius via .dgf-btn). */
export const btnLink = (variant: Variant = 'primary') => cn('dgf-btn inline-flex h-10 items-center justify-center gap-2 px-4 text-sm font-semibold transition', variants[variant]);

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { key: T; label: string; icon?: LucideIcon; count?: number }[]; value: T; onChange: (key: T) => void; label: string }) {
    return (
        <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto rounded-[18px] bg-white p-1 shadow-[0_1px_2px_rgba(120,60,0,0.06)] ring-1 ring-[#E8E7E3]">
            {tabs.map(({ key, label: text, icon: Icon, count }) => (
                <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={value === key}
                    onClick={() => onChange(key)}
                    className={cn(
                        'inline-flex shrink-0 items-center gap-2 px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors',
                        value === key ? 'bg-[#E98735] text-[#273142] shadow-[0_6px_14px_-8px_rgba(201,104,30,0.8)]' : 'text-dgf-muted hover:bg-dgf-orange-wash hover:text-dgf-ink',
                    )}
                >
                    {Icon && <Icon className="size-4" />}
                    {text}
                    {count !== undefined && (
                        <span className={cn('rounded-full px-1.5 text-[0.7rem]', value === key ? 'bg-white/60 text-[#273142]' : 'bg-[#F1EFEA] text-dgf-muted')}>{count}</span>
                    )}
                </button>
            ))}
        </div>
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
        orange: 'bg-gradient-to-br from-[#F19A50] to-[#E98735] text-[#273142]',
        green: 'bg-[#27865B] text-white',
        ink: 'bg-[#EEF0F3] text-[#4A5363]',
        alert: 'bg-[#FDECEA] text-[#B42318]',
    }[tone];
    return (
        <div className="dgf-panel flex min-w-0 items-center gap-3.5 p-4">
            <span aria-hidden className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', chip)}>
                <Icon className="size-5" />
            </span>
            <div className="min-w-0">
                <p className="text-[0.68rem] font-semibold tracking-wide break-words text-dgf-muted uppercase">{label}</p>
                <p className="dgf-num font-serif text-[1.45rem] leading-tight font-bold break-words text-dgf-ink"><CountUp value={value} /></p>
                {note && <p className="text-xs break-words text-dgf-muted">{note}</p>}
            </div>
        </div>
    );
}
