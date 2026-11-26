import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { moduleIcon } from '@/lib/modules';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import AppLogo from './app-logo';

export function AppSidebar() {
    const { navigation = [], alertCounts = {} } = usePage<SharedData>().props;
    const unreadAlerts = Object.values(alertCounts).reduce((n, v) => n + (v ?? 0), 0);
    const url = usePage().url;
    const { state, toggleSidebar } = useSidebar();
    const isActive = (href: string) => url === href || url.startsWith(href + '/') || url.startsWith(href + '?');
    const badges: Record<string, number> = { alertes: unreadAlerts };
    let row = 0; // hover colour alternates orange / green down the menu

    return (
        <Sidebar collapsible="icon" variant="sidebar" className="border-r border-[#EFEEEA] dark:border-white/5">
            <SidebarHeader className="px-3 pt-4 pb-3">
                <div className="flex items-center gap-2 group-data-[collapsible=icon]:flex-col">
                    <Link href="/dashboard" prefetch className="flex min-w-0 flex-1 items-center gap-2.5 rounded outline-offset-2" aria-label="Accueil de la plateforme DGF">
                        <AppLogo />
                    </Link>
                    <button
                        type="button"
                        onClick={toggleSidebar}
                        aria-label={state === 'collapsed' ? 'Déplier le menu' : 'Replier le menu'}
                        className="flex size-8 shrink-0 items-center justify-center text-[#7B8494] hover:bg-[#FFF1E5] hover:text-[#C9681E] dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                        {state === 'collapsed' ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
                    </button>
                </div>
            </SidebarHeader>
            <SidebarContent className="gap-0 py-1">
                {navigation.map((group) => (
                    <SidebarGroup key={group.group} className="py-1">
                        <SidebarGroupLabel className="h-6 text-[0.62rem] font-semibold tracking-[0.12em] text-dgf-muted uppercase dark:text-white/45">{group.group}</SidebarGroupLabel>
                        <SidebarMenu className="gap-0.5">
                            {group.items.map((item) => (
                                <SidebarMenuItem key={item.key}>
                                    <NavLink href={item.url} title={item.title} active={item.match.some((m) => isActive(m)) && !(item.key === 'projets' && /^\/projets\/(preparation|financement|marches|echeances)/.test(url))} moduleKey={item.key} badge={badges[item.key]} alt={row++ % 2 === 1} />
                                </SidebarMenuItem>
                            ))}
                        </SidebarMenu>
                    </SidebarGroup>
                ))}
            </SidebarContent>
            <SidebarFooter className="px-3 pb-3">
                <div className="border-t border-[#EFEEEA] pt-2 dark:border-white/10">
                    <NavUser />
                </div>
            </SidebarFooter>
        </Sidebar>
    );
}

const navClass = (alt: boolean) =>
    cn(
        'relative h-9 rounded-xl text-[0.86rem] font-medium text-[#3A4354] transition-colors dark:text-white/80',
        // hover alternates the two national accents line after line
        alt ? 'hover:bg-[#EAF5EE] hover:text-[#1F6E4A] dark:hover:bg-[#27865B]/20 dark:hover:text-white' : 'hover:bg-[#FFF1E5] hover:text-[#9C5118] dark:hover:bg-[#E98735]/20 dark:hover:text-white',
        'data-[active=true]:bg-[#FFF1E5] data-[active=true]:font-semibold data-[active=true]:text-[#9C5118] dark:data-[active=true]:bg-white/10 dark:data-[active=true]:text-[#FFB36B]',
        'data-[active=true]:before:absolute data-[active=true]:before:inset-y-1.5 data-[active=true]:before:left-0 data-[active=true]:before:w-[3px] data-[active=true]:before:rounded-full data-[active=true]:before:bg-[#E98735]',
    );

function NavLink({ href, title, active, moduleKey, badge, alt }: { href: string; title: string; active: boolean; moduleKey: string; badge?: number; alt: boolean }) {
    const Icon = moduleIcon(moduleKey);
    return (
        <SidebarMenuButton asChild isActive={active} tooltip={title} className={navClass(alt)}>
            <Link href={href} prefetch>
                <span className="relative flex size-5 shrink-0 items-center justify-center">
                    <Icon aria-hidden className={cn('size-[1.15rem]', active ? 'text-[#E98735]' : '')} />
                    {!!badge && <span aria-hidden className="absolute -top-0.5 -right-0.5 hidden size-2 rounded-full bg-[#E98735] ring-2 ring-white group-data-[collapsible=icon]:block dark:ring-[#17130f]" />}
                </span>
                <span className="truncate">{title}</span>
                {!!badge && (
                    <span className="ml-auto rounded-full bg-[#FFF1E5] px-2 py-0.5 text-[0.68rem] font-bold text-[#9C5118] group-data-[collapsible=icon]:hidden dark:bg-[#E98735]/25 dark:text-[#FFB36B]" aria-label={`${badge} en attente`}>
                        {badge}
                    </span>
                )}
            </Link>
        </SidebarMenuButton>
    );
}
