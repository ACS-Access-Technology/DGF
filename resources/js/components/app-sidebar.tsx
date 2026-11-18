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
} from '@/components/ui/sidebar';
import { moduleIcon } from '@/lib/modules';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import AppLogo from './app-logo';

// Lots follow CDC § 3.2. A module appears only if the server granted it (Access::navigation).
const GROUPS = [
    { lot: 'P1', title: 'Socle et cœur métier' },
    { lot: 'P2', title: 'Processus critiques' },
    { lot: 'P3', title: 'Fonctions support' },
];

export function AppSidebar() {
    const { navigation = [] } = usePage<SharedData>().props;
    const url = usePage().url;
    const isActive = (href: string) => url === href || url.startsWith(href + '/') || url.startsWith(href + '?');
    const top = navigation.filter((item) => !item.lot);

    return (
        <Sidebar collapsible="icon" variant="sidebar" className="border-r-0">
            <SidebarHeader className="border-b border-[#273142]/10 px-3 py-4">
                <Link href="/dashboard" prefetch className="flex items-center gap-2.5 rounded outline-offset-2" aria-label="Accueil de la plateforme DGF">
                    <AppLogo />
                </Link>
            </SidebarHeader>
            <SidebarContent className="gap-0 py-2">
                <SidebarGroup className="py-1">
                    <SidebarMenu>
                        {top.map((item) => (
                            <SidebarMenuItem key={item.key}>
                                <NavLink href={item.url} title={item.title} active={isActive(item.url)} moduleKey={item.key} />
                            </SidebarMenuItem>
                        ))}
                    </SidebarMenu>
                </SidebarGroup>
                {GROUPS.map((group) => {
                    const items = navigation.filter((item) => item.lot === group.lot);
                    if (!items.length) return null;
                    return (
                        <SidebarGroup key={group.lot} className="border-t border-[#273142]/10 py-2">
                            <SidebarGroupLabel className="h-6 gap-2 text-[0.63rem] font-semibold tracking-[0.12em] text-[#273142]/80 uppercase">
                                <span className="rounded-md bg-white/70 px-1 text-[0.58rem] text-[#273142]">{group.lot}</span>
                                {group.title}
                            </SidebarGroupLabel>
                            <SidebarMenu>
                                {items.map((item) => (
                                    <SidebarMenuItem key={item.key}>
                                        <NavLink href={item.url} title={item.title} active={isActive(item.url)} moduleKey={item.key} number={item.number} planned={item.planned} />
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroup>
                    );
                })}
            </SidebarContent>
            <SidebarFooter className="border-t border-[#273142]/10 bg-white/25">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}

function NavLink({ href, title, active, moduleKey, number, planned = false }: { href: string; title: string; active: boolean; moduleKey: string; number?: number | null; planned?: boolean }) {
    const Icon = moduleIcon(moduleKey);
    return (
        <SidebarMenuButton
            asChild
            isActive={active}
            tooltip={planned ? `${title} — planifié` : title}
            className={cn(
                'relative h-9 rounded-xl text-[0.86rem] text-[#273142] hover:bg-white/30 hover:text-[#273142]',
                'data-[active=true]:bg-white data-[active=true]:font-semibold data-[active=true]:text-[#273142] data-[active=true]:shadow-[0_6px_14px_-10px_rgba(39,49,66,0.6)]',
                'data-[active=true]:after:absolute data-[active=true]:after:inset-y-2 data-[active=true]:after:left-0 data-[active=true]:after:w-[3px] data-[active=true]:after:rounded-full data-[active=true]:after:bg-[#27865B]',
                planned && 'text-[#273142]/70',
            )}
        >
            <Link href={href} prefetch={!planned}>
                <Icon aria-hidden className={cn('size-4 shrink-0', active ? 'text-[#C9681E]' : planned ? 'text-[#273142]/50' : 'text-[#273142]/80')} />
                <span className="truncate">{title}</span>
                {number && <span className="ml-auto font-mono text-[0.6rem] text-[#273142]/55 group-data-[collapsible=icon]:hidden">{String(number).padStart(2, '0')}</span>}
            </Link>
        </SidebarMenuButton>
    );
}
