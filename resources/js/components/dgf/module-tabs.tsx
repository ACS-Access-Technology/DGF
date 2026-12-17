import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';

/** Tabs of a merged project module (config/dgf.php `module_tabs`): each tab is a screen of its own. */
export function ModuleTabs({ module }: { module: string }) {
    const { moduleTabs = {} } = usePage<SharedData>().props;
    const path = usePage().url.split('?')[0];
    const tabs = moduleTabs[module] ?? [];
    if (tabs.length < 2) return null;
    const current = tabs.filter((t) => path === t.url || path.startsWith(t.url + '/')).sort((a, b) => b.url.length - a.url.length)[0]?.url;
    return (
        <nav
            aria-label="Parties du module"
            className="flex gap-1.5 overflow-x-auto min-[1600px]:flex-wrap min-[1600px]:overflow-visible"
        >
            {tabs.map((tab) => {
                const active = tab.url === current;
                return (
                    <Link
                        key={tab.url}
                        href={tab.url}
                        prefetch
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                            // dgf-btn: links get the platform's button radius, like the <Tabs> buttons
                            'dgf-btn shrink-0 px-3.5 py-2 text-[0.84rem] font-semibold whitespace-nowrap ring-1 transition-colors ring-inset focus-visible:ring-2 focus-visible:ring-[#27865B] focus-visible:outline-none',
                            active
                                ? 'dgf-selected ring-transparent'
                                : 'bg-white text-[#5F6B7C] ring-[#DFE2E7] hover:text-[#1F6E4A] dark:bg-white/5 dark:text-white/80 dark:ring-white/10 dark:hover:bg-white/10',
                        )}
                    >
                        {tab.label}
                    </Link>
                );
            })}
        </nav>
    );
}
