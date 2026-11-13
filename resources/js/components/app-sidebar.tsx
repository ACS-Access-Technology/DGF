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
    { lot: 'P1', title: 'Socle et cœur métier', tone: 'bg-white/25 text-white' },
    { lot: 'P2', title: 'Processus critiques', tone: 'bg-[#0E7A40] text-white' },
    { lot: 'P3', title: 'Fonctions support', tone: 'bg-white text-[#9A4C14]' },
];

export function AppSidebar() {
    const { navigation = [] } = usePage<SharedData>().props;
    const url = usePage().url;
    const isActive = (href: string) => url === href || url.startsWith(href + '/') || url.startsWith(href + '?');
    const top = navigation.filter((item) => !item.lot);

    return (
        <Sidebar collapsible="icon" variant="sidebar" className="border-r-0">
            <SidebarHeader className="border-b border-white/15 px-3 py-4">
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
                        <SidebarGroup key={group.lot} className="py-1.5">
                            <SidebarGroupLabel className="h-6 gap-2 text-[0.65rem] font-semibold tracking-[0.12em] text-white/85 uppercase">
                                <span className={cn('rounded-full px-1.5 py-px text-[0.6rem]', group.tone)}>{group.lot}</span>
                                {group.title}
                            </SidebarGroupLabel>
                            <SidebarMenu>
                                {items.map((item) => (
                                    <SidebarMenuItem key={item.key}>
                                        <NavLink
                                            href={item.url}
                                            title={item.title}
                                            active={isActive(item.url)}
                                            moduleKey={item.key}
                                            number={item.number}
                                            planned={item.planned}
                                        />
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroup>
                    );
                })}
            </SidebarContent>
            <SidebarFooter className="border-t border-white/20">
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
                'relative h-9 rounded-xl text-[0.86rem] text-white hover:bg-white/14 hover:text-white',
                'data-[active=true]:bg-white data-[active=true]:font-bold data-[active=true]:text-[#9A4C14] data-[active=true]:shadow-[0_6px_16px_-8px_rgba(60,20,0,0.7)]',
                'data-[active=true]:after:absolute data-[active=true]:after:inset-y-2 data-[active=true]:after:left-0 data-[active=true]:after:w-[3px] data-[active=true]:after:rounded-full data-[active=true]:after:bg-gradient-to-b data-[active=true]:after:from-[#F47F00] data-[active=true]:after:to-[#009A44]',
                planned && 'text-white/70',
            )}
        >
            <Link href={href} prefetch={!planned}>
                <span
                    aria-hidden
                    className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-lg',
                        active ? 'bg-gradient-to-br from-[#E8822E] to-[#9A4C14] text-white' : planned ? 'bg-white/10 text-white/60' : 'bg-white/18 text-white',
                    )}
                >
                    <Icon className="size-3.5" />
                </span>
                <span className="truncate">{title}</span>
                {number && <span className="ml-auto font-mono text-[0.62rem] text-white/60 group-data-[collapsible=icon]:hidden">{String(number).padStart(2, '0')}</span>}
            </Link>
        </SidebarMenuButton>
    );
}
