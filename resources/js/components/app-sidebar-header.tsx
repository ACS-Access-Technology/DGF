import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type BreadcrumbItem as BreadcrumbItemType, type SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import { useAppearance } from '@/hooks/use-appearance';
import { Bell, LogOut, Moon, Sun, TriangleAlert } from 'lucide-react';

export function AppSidebarHeader({ breadcrumbs = [] }: { breadcrumbs?: BreadcrumbItemType[] }) {
    const { unreadNotifications, alertCounts = {}, announcement, environment, context, contexts = {}, activeContext } = usePage<SharedData>().props;
    const unreadAlerts = Object.values(alertCounts).reduce((n, v) => n + (v ?? 0), 0);
    const breakdown = `Alertes ouvertes : ${alertCounts.critique ?? 0} critique(s), ${alertCounts.haute ?? 0} haute(s), ${alertCounts.moyenne ?? 0} moyenne(s), ${alertCounts.information ?? 0} information(s)`;
    const { appearance, updateAppearance } = useAppearance();
    const dark = appearance === 'dark' || (appearance === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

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
                        title="Environnement hors production"
                    >
                        {environment}
                    </span>
                )}
                {context && (
                    <span
                        className="border-dgf-orange-soft bg-dgf-orange-wash text-dgf-orange-ink hidden max-w-[22rem] truncate rounded-full border px-3 py-1 text-xs font-semibold md:inline dark:border-white/15 dark:bg-white/5 dark:text-[#F6B47A]"
                        title={`Profil connecté : ${context}`}
                    >
                        {context}
                    </span>
                )}
                {Object.keys(contexts).length > 1 && (
                    <select
                        aria-label="Changer de contexte"
                        value={activeContext ?? ''}
                        onChange={(e) => router.post('/contexte', { context: e.target.value })}
                        className="border-dgf-line text-dgf-ink rounded-full border bg-white px-2 py-1 text-xs font-semibold dark:bg-white/5 dark:text-white"
                    >
                        {Object.entries(contexts).map(([key, label]) => (
                            <option key={key} value={key}>
                                {label}
                            </option>
                        ))}
                    </select>
                )}
                <HeaderCounter href="/alertes" label={breakdown} count={unreadAlerts} icon={<TriangleAlert className="size-4" />} />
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
                {/* one click back to the profile picker */}
                <Link
                    href={route('logout')}
                    method="post"
                    as="button"
                    className="text-dgf-muted hover:bg-dgf-orange-wash hover:text-dgf-ink inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-semibold"
                    title="Se déconnecter pour changer de profil"
                >
                    <LogOut className="size-4" />
                    <span className="hidden lg:inline">Changer de profil</span>
                </Link>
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
