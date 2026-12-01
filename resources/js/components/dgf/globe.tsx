import markup from '@/components/dgf/globe-markup.svg?raw';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { type ReactNode } from 'react';

/**
 * Spinning globe of the static mock-up: the land map slides one full revolution inside the disc
 * (dgf.css, globe-rotation). The call to action placed on the disc stays still.
 */
export function GlobeAction({ href, label, icon, short, className }: { href?: string; label?: string; icon?: ReactNode; short?: string; className?: string }) {
    const disc = (
        <>
            <span aria-hidden className="pointer-events-none absolute inset-0" dangerouslySetInnerHTML={{ __html: markup }} />
            {href && (
                <span className="relative flex flex-col items-center gap-0.5 rounded-full bg-white px-2.5 py-1.5 text-[0.68rem] leading-tight font-bold text-[#273142] shadow-[0_6px_14px_-6px_rgba(80,35,0,0.7)] transition-transform group-hover:scale-105 md:px-3">
                    {icon}
                    {short && <span className="hidden md:inline">{short}</span>}
                </span>
            )}
        </>
    );
    const frame = cn('relative grid size-16 shrink-0 place-items-center md:size-24', className);
    if (!href) {
        return (
            <span aria-hidden className={frame}>
                {disc}
            </span>
        );
    }
    return (
        <Link href={href} title={label} aria-label={label} className={cn('group', frame)}>
            {disc}
        </Link>
    );
}
