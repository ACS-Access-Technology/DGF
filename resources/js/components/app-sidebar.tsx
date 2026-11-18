import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { moduleIcon } from '@/lib/modules';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, ChevronsLeft, ChevronsRight, Headset } from 'lucide-react';
import AppLogo from './app-logo';

// Lots follow CDC § 3.2. A module appears only if the server granted it (Access::navigation).
const GROUPS = [
    { lot: 'P1', title: 'Socle et cœur métier' },
    { lot: 'P2', title: 'Processus critiques' },
    { lot: 'P3', title: 'Fonctions support' },
];

export function AppSidebar() {
    const { navigation = [], unreadAlerts = 0 } = usePage<SharedData>().props;
    const url = usePage().url;
    const { state, toggleSidebar } = useSidebar();
    const isActive = (href: string) => url === href || url.startsWith(href + '/') || url.startsWith(href + '?');
    const top = navigation.filter((item) => !item.lot);
    const badges: Record<string, number> = { alertes: unreadAlerts };
    let row = 0; // running index: hover colour alternates orange / green down the whole menu

    return (
        <Sidebar collapsible="icon" variant="sidebar" className="border-r border-[#EFEEEA] dark:border-white/5">
            <SidebarHeader className="px-3 pt-4 pb-2">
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
                <SidebarGroup className="py-1">
                    <SidebarMenu className="gap-1">
                        {top.map((item) => (
                            <SidebarMenuItem key={item.key}>
                                <NavLink href={item.url} title={item.title} active={isActive(item.url)} moduleKey={item.key} badge={badges[item.key]} alt={row++ % 2 === 1} />
                            </SidebarMenuItem>
                        ))}
                    </SidebarMenu>
                </SidebarGroup>
                {GROUPS.map((group) => {
                    const items = navigation.filter((item) => item.lot === group.lot);
                    if (!items.length) return null;
                    return (
                        <SidebarGroup key={group.lot} className="py-1.5">
                            <SidebarGroupLabel className="h-6 gap-2 text-[0.62rem] font-semibold tracking-[0.12em] text-[#8A93A3] uppercase dark:text-white/45">
                                <span className="rounded-md bg-[#F4F3F0] px-1 text-[0.58rem] text-[#4A5363] dark:bg-white/10 dark:text-white/80">{group.lot}</span>
                                {group.title}
                            </SidebarGroupLabel>
                            <SidebarMenu className="gap-1">
                                {items.map((item) => (
                                    <SidebarMenuItem key={item.key}>
                                        <NavLink href={item.url} title={item.title} active={isActive(item.url)} moduleKey={item.key} number={item.number} planned={item.planned} alt={row++ % 2 === 1} />
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroup>
                    );
                })}
            </SidebarContent>
            <SidebarFooter className="gap-3 px-3 pb-3">
                {/* help card, the counterpart of the reference « Upgrade » card */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#FFF1E5] via-[#FFF8F1] to-[#EAF5EE] p-4 group-data-[collapsible=icon]:hidden dark:from-white/8 dark:via-white/5 dark:to-[#27865B]/15">
                    <span aria-hidden className="absolute -top-6 -right-6 size-20 rounded-full bg-[#E98735]/25 blur-md" />
                    <span aria-hidden className="absolute -right-2 -bottom-8 size-16 rounded-full bg-[#27865B]/20 blur-md" />
                    <Headset aria-hidden className="absolute top-4 right-4 size-9 text-[#E98735]/70" />
                    <p className="relative text-sm font-bold text-[#273142] dark:text-white">Besoin d’aide ?</p>
                    <p className="relative mt-0.5 pr-8 text-xs text-[#5F6B7C] dark:text-white/65">Un incident ou une question sur la plateforme</p>
                    <Link href="/informatique" className="dgf-btn relative mt-3 inline-flex items-center gap-1.5 bg-[#273142] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1B2330] dark:bg-white dark:text-[#273142]">
                        Ouvrir un ticket <ArrowRight className="size-3.5" />
                    </Link>
                </div>
                <div className="border-t border-[#EFEEEA] pt-2 dark:border-white/10">
                    <NavUser />
                </div>
            </SidebarFooter>
        </Sidebar>
    );
}

function NavLink({ href, title, active, moduleKey, number, planned = false, badge, alt }: { href: string; title: string; active: boolean; moduleKey: string; number?: number | null; planned?: boolean; badge?: number; alt: boolean }) {
    const Icon = moduleIcon(moduleKey);
    return (
        <SidebarMenuButton
            asChild
            isActive={active}
            tooltip={planned ? `${title} — planifié` : title}
            className={cn(
                'relative h-10 rounded-xl text-[0.88rem] font-medium text-[#3A4354] transition-colors dark:text-white/80',
                // hover alternates the two national accents line after line
                alt ? 'hover:bg-[#EAF5EE] hover:text-[#1F6E4A] dark:hover:bg-[#27865B]/20 dark:hover:text-white' : 'hover:bg-[#FFF1E5] hover:text-[#9C5118] dark:hover:bg-[#E98735]/20 dark:hover:text-white',
                'data-[active=true]:bg-[#FFF1E5] data-[active=true]:font-semibold data-[active=true]:text-[#9C5118] dark:data-[active=true]:bg-white/10 dark:data-[active=true]:text-[#FFB36B]',
                'data-[active=true]:before:absolute data-[active=true]:before:inset-y-1.5 data-[active=true]:before:left-0 data-[active=true]:before:w-[3px] data-[active=true]:before:rounded-full data-[active=true]:before:bg-[#E98735]',
                planned && 'opacity-60',
            )}
        >
            <Link href={href} prefetch={!planned}>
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
                {!badge && number && <span className="ml-auto font-mono text-[0.6rem] text-[#A3A099] group-data-[collapsible=icon]:hidden dark:text-white/35">{String(number).padStart(2, '0')}</span>}
            </Link>
        </SidebarMenuButton>
    );
}
