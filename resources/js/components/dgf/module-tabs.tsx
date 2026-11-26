import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';

/** Tabs of a merged project module (config/dgf.php `module_tabs`): each tab is a screen of its own. */
export function ModuleTabs({ module }: { module: string }) {
    const { moduleTabs = {} } = usePage<SharedData>().props;
    const path = usePage().url.split('?')[0];
    const tabs = moduleTabs[module] ?? [];
    if (tabs.length < 2) return null;
    return (
        <nav
            aria-label="Parties du module"
            className="flex gap-1 overflow-x-auto rounded-[18px] bg-white p-1 shadow-[0_1px_2px_rgba(120,60,0,0.06)] ring-1 ring-[#E8E7E3] dark:bg-white/5 dark:ring-white/10"
        >
            {tabs.map((tab) => {
                const active = path === tab.url;
                return (
                    <Link
                        key={tab.url}
                        href={tab.url}
                        prefetch
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                            // dgf-btn: links get the platform's 15 px button radius, like the <Tabs> buttons
                            'dgf-btn shrink-0 px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors',
                            active
                                ? 'bg-[#E98735] text-[#273142] shadow-[0_6px_14px_-8px_rgba(201,104,30,0.8)]'
                                : 'text-dgf-muted hover:bg-dgf-orange-wash hover:text-dgf-ink',
                        )}
                    >
                        {tab.label}
                    </Link>
                );
            })}
        </nav>
    );
}
