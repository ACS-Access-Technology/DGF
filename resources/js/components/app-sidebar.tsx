import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { type NavItem, type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { Bell, FolderKanban, LayoutGrid, type LucideIcon } from 'lucide-react';
import AppLogo from './app-logo';

const icons: Record<string, LucideIcon> = {
    dashboard: LayoutGrid,
    alertes: Bell,
    projets: FolderKanban,
};

export function AppSidebar() {
    const { navigation } = usePage<SharedData>().props;
    const items: NavItem[] = (navigation ?? []).map((item) => ({
        title: item.planned ? `${item.title} · Planifié` : item.title,
        url: item.url,
        icon: icons[item.key] ?? FolderKanban,
    }));

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>
            <SidebarContent>
                <NavMain items={items} />
            </SidebarContent>
            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
