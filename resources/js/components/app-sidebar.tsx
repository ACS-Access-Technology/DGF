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
        <Sidebar collapsible="icon" variant="sidebar" className="border-r border-dgf-rule">
            <SidebarHeader className="border-b border-dgf-rule px-3 py-3">
                <Link href="/dashboard" prefetch className="flex items-center gap-2.5 rounded outline-offset-2" aria-label="Accueil de la plateforme DGF">
                    <AppLogo />
                </Link>
            </SidebarHeader>
            <SidebarContent className="gap-0 py-2">
                <SidebarGroup className="py-1">
                    <SidebarMenu>
                        {top.map((item) => (
                            <SidebarMenuItem key={item.key}>
                                <NavLink href={item.url} title={item.title} active={isActive(item.url)} mark={item.key === 'alertes' ? '!' : '◆'} />
                            </SidebarMenuItem>
                        ))}
                    </SidebarMenu>
                </SidebarGroup>
                {GROUPS.map((group) => {
                    const items = navigation.filter((item) => item.lot === group.lot);
                    if (!items.length) return null;
                    return (
                        <SidebarGroup key={group.lot} className="py-1.5">
                            <SidebarGroupLabel className="h-6 gap-2 text-[0.65rem] font-semibold tracking-[0.12em] text-dgf-muted uppercase">
                                <span className="text-dgf-orange-ink">{group.lot}</span>
                                {group.title}
                            </SidebarGroupLabel>
                            <SidebarMenu>
                                {items.map((item) => (
                                    <SidebarMenuItem key={item.key}>
                                        <NavLink
                                            href={item.url}
                                            title={item.title}
                                            active={isActive(item.url)}
                                            mark={String(item.number).padStart(2, '0')}
                                            planned={item.planned}
                                        />
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroup>
                    );
                })}
            </SidebarContent>
            <SidebarFooter className="border-t border-dgf-rule">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}

function NavLink({ href, title, active, mark, planned = false }: { href: string; title: string; active: boolean; mark: string; planned?: boolean }) {
    return (
        <SidebarMenuButton
            asChild
            isActive={active}
            tooltip={planned ? `${title} — planifié` : title}
            className={cn(
                'relative h-8 rounded-sm text-[0.84rem] text-dgf-ink',
                'data-[active=true]:bg-dgf-orange-soft data-[active=true]:font-semibold data-[active=true]:text-dgf-ink',
                'data-[active=true]:before:absolute data-[active=true]:before:inset-y-1 data-[active=true]:before:-left-2 data-[active=true]:before:w-[3px] data-[active=true]:before:bg-dgf-orange',
                planned && 'text-dgf-muted',
            )}
        >
            <Link href={href} prefetch={!planned}>
                <span
                    aria-hidden
                    className={cn(
                        'dgf-num flex w-5 shrink-0 justify-center font-mono text-[0.68rem] font-semibold',
                        active ? 'text-dgf-orange-ink' : planned ? 'text-dgf-stone' : 'text-dgf-muted',
                    )}
                >
                    {mark}
                </span>
                <span className="truncate">{title}</span>
                {planned && <span className="ml-auto text-[0.6rem] font-semibold tracking-wide text-dgf-muted uppercase group-data-[collapsible=icon]:hidden">Planifié</span>}
            </Link>
        </SidebarMenuButton>
    );
}
