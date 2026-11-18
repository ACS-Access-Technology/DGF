import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type BreadcrumbItem as BreadcrumbItemType, type SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import { useAppearance } from '@/hooks/use-appearance';
import { Bell, Moon, Search, Sun, TriangleAlert } from 'lucide-react';
import { FormEvent, useState } from 'react';

export function AppSidebarHeader({ breadcrumbs = [] }: { breadcrumbs?: BreadcrumbItemType[] }) {
    const { unreadNotifications, unreadAlerts, announcement, environment } = usePage<SharedData>().props;
    const [q, setQ] = useState('');
    const { appearance, updateAppearance } = useAppearance();
    const dark = appearance === 'dark' || (appearance === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const search = (event: FormEvent) => {
        event.preventDefault();
        if (q.trim()) router.get('/recherche', { q: q.trim() });
    };

    return (
        <header className="sticky top-0 z-20 flex shrink-0 flex-col bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
            {announcement && (
                <div role="status" className="border-b border-dgf-orange-soft bg-dgf-orange-wash px-4 py-2 text-sm text-dgf-ink md:px-6">
                    <strong className="font-semibold">{announcement.title}.</strong> {announcement.body}
                </div>
            )}
            <div className="flex h-14 items-center gap-2 px-3 md:gap-3 md:px-5">
                <SidebarTrigger className="-ml-1 text-dgf-muted hover:text-dgf-ink" />
                <span aria-hidden className="hidden h-5 w-px bg-dgf-line md:block" />
                <div className="min-w-0 flex-1">
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </div>
                {environment && (
                    <span
                        className="hidden rounded-sm border border-dashed border-dgf-orange px-1.5 py-0.5 text-[0.65rem] font-bold tracking-[0.14em] text-dgf-orange-ink sm:inline"
                        title="Environnement hors production — données fictives"
                    >
                        {environment}
                    </span>
                )}
                <form onSubmit={search} role="search" className="relative hidden md:block">
                    <label className="sr-only" htmlFor="global-search">
                        Rechercher dans la plateforme
                    </label>
                    <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-dgf-muted" />
                    <input
                        id="global-search"
                        value={q}
                        onChange={(event) => setQ(event.target.value)}
                        placeholder="Projet, convention, document…"
                        className="h-9 w-64 rounded-full border border-[#E8E7E3] bg-[#F8F7F4] pr-3 pl-8 text-sm text-dgf-ink outline-none placeholder:text-dgf-muted focus:border-dgf-orange focus:bg-white lg:w-80 dark:border-white/10 dark:bg-white/5 dark:focus:bg-white/10"
                    />
                </form>
                <Link href="/recherche" className="rounded-sm p-2 text-dgf-muted hover:bg-dgf-orange-wash hover:text-dgf-ink md:hidden" aria-label="Rechercher">
                    <Search className="size-4" />
                </Link>
                <HeaderCounter href="/alertes" label="Alertes ouvertes" count={unreadAlerts ?? 0} icon={<TriangleAlert className="size-4" />} />
                <HeaderCounter href="/notifications" label="Notifications non lues" count={unreadNotifications} icon={<Bell className="size-4" />} />
                <button
                    type="button"
                    onClick={() => updateAppearance(dark ? 'light' : 'dark')}
                    aria-pressed={dark}
                    aria-label={dark ? 'Passer en mode clair' : 'Passer en mode sombre'}
                    title={dark ? 'Mode clair' : 'Mode sombre'}
                    className="p-2 text-dgf-muted hover:bg-dgf-orange-wash hover:text-dgf-ink"
                >
                    {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                </button>
            </div>
            {/* orange → white → green hairline, the platform signature */}
            <span aria-hidden className="h-[3px] w-full bg-gradient-to-r from-[#E98735] via-[#F6B47A] to-[#FFF1E5]" />
        </header>
    );
}

function HeaderCounter({ href, label, count, icon }: { href: string; label: string; count: number; icon: React.ReactNode }) {
    return (
        <Link href={href} className="relative rounded-full p-2 text-dgf-muted hover:bg-dgf-orange-wash hover:text-dgf-ink" aria-label={`${label} : ${count}`} title={label}>
            {icon}
            {count > 0 && (
                <span className="dgf-num absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E98735] px-1 text-[0.62rem] font-bold text-[#273142]">
                    {count > 99 ? '99+' : count}
                </span>
            )}
        </Link>
    );
}
