import { NavUser } from '@/components/nav-user';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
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
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { moduleIcon } from '@/lib/modules';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { ChevronDown, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useState } from 'react';
import AppLogo from './app-logo';

export function AppSidebar() {
    const { navigation = [], alertCounts = {} } = usePage<SharedData>().props;
    const unreadAlerts = Object.values(alertCounts).reduce((n, v) => n + (v ?? 0), 0);
    const url = usePage().url;
    const { state, toggleSidebar } = useSidebar();
    const isActive = (href: string) => url === href || url.startsWith(href + '/') || url.startsWith(href + '?');
    const badges: Record<string, number> = { alertes: unreadAlerts };
    const activeKey = navigation
        .flatMap((g) => g.items)
        .flatMap((item) => item.match.filter((m) => isActive(m)).map((m) => ({ key: item.key, length: m.length })))
        .sort((x, y) => y.length - x.length)[0]?.key;
    const isCurrent = (item: { key: string }) => item.key === activeKey;
    let row = 0; // hover colour alternates orange / green down the menu

    return (
        <Sidebar collapsible="icon" variant="sidebar" className="border-r border-[#DFE2E7] dark:border-white/5">
            <SidebarHeader className="px-3 pt-4 pb-3">
                <div className="flex items-center gap-2 group-data-[collapsible=icon]:flex-col">
                    <Link
                        href="/dashboard"
                        prefetch
                        className="flex min-w-0 flex-1 items-center gap-2.5 rounded outline-offset-2"
                        aria-label="Accueil de la plateforme DGF"
                    >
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
                {navigation.map((group, index) => {
                    const accent = groupAccent(group.key);
                    return group.collapsible ? (
                        <FoldingSection key={group.group} group={group} accent={accent} isCurrent={isCurrent} badges={badges} />
                    ) : (
                        <SidebarGroup
                            key={group.group}
                            className={cn('px-2 pb-1 pt-2', index > 0 && 'mt-1 border-t border-[#EFEEEA] dark:border-white/10')}
                        >
                            <SidebarGroupLabel className={headerClass}>
                                <span aria-hidden className={cn('h-3 w-[3px] shrink-0 rounded-full', accent)} />
                                <span className="truncate">{group.group}</span>
                            </SidebarGroupLabel>
                            <SidebarMenu className="gap-1">
                                {group.items.map((item) => (
                                    <SidebarMenuItem key={item.key}>
                                        <NavLink
                                            href={item.url}
                                            title={item.title}
                                            active={isCurrent(item)}
                                            moduleKey={item.key}
                                            badge={badges[item.key]}
                                            alt={row++ % 2 === 1}
                                        />
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroup>
                    );
                })}
            </SidebarContent>
            <SidebarFooter className="px-3 pb-3">
                <div className="border-t border-[#EFEEEA] pt-2 dark:border-white/10">
                    <NavUser />
                </div>
            </SidebarFooter>
        </Sidebar>
    );
}

/** One colour per section: the tab groups read as chapters, not as pages. */
const GROUP_ACCENT: Record<string, string> = {
    pilotage: 'bg-[#8A938D] dark:bg-white/40',
    gestion_projets: 'bg-[#E98735]',
    gestion_partenaires: 'bg-[#27865B]',
    documentation: 'bg-[#273142] dark:bg-white/60',
};
const groupAccent = (key: string | null | undefined) => GROUP_ACCENT[key ?? ''] ?? 'bg-[#8A938D] dark:bg-white/40';

/** Section heading (small caps on a soft band) — deliberately unlike the page links below it. */
const headerClass =
    'mb-1.5 flex h-8 w-full items-center gap-2 rounded-[7px] bg-[#F2F4F1] px-2 text-[0.62rem] font-bold tracking-[0.16em] text-[#5F6B7C] uppercase shadow-none dark:bg-white/[0.05] dark:text-white/55';

const navClass = (alt: boolean) =>
    cn(
        // mock-up menu: muted text, light hover, the active entry in green relief with white text
        'relative h-9 rounded-[9px] text-[0.86rem] font-medium text-[#5F6B7C] transition-colors dark:text-white/80',
        alt ? 'hover:bg-[#F3F5F3] hover:text-[#273142]' : 'hover:bg-[#F3F5F3] hover:text-[#273142]',
        'dark:hover:bg-white/10 dark:hover:text-white',
        'data-[active=true]:dgf-selected data-[active=true]:font-semibold data-[active=true]:text-white data-[active=true]:hover:text-white',
    );

function NavLink({
    href,
    title,
    active,
    moduleKey,
    badge,
    alt,
}: {
    href: string;
    title: string;
    active: boolean;
    moduleKey: string;
    badge?: number;
    alt: boolean;
}) {
    const Icon = moduleIcon(moduleKey);
    return (
        <SidebarMenuButton asChild isActive={active} tooltip={title} className={navClass(alt)}>
            <Link href={href} prefetch>
                <span className="relative flex size-5 shrink-0 items-center justify-center">
                    <Icon aria-hidden className={cn('size-[1.15rem]', active ? 'text-white' : '')} />
                    {!!badge && (
                        <span
                            aria-hidden
                            className="absolute -top-0.5 -right-0.5 hidden size-2 rounded-full bg-[#E98735] ring-2 ring-white group-data-[collapsible=icon]:block dark:ring-[#17130f]"
                        />
                    )}
                </span>
                <span className="truncate">{title}</span>
                {!!badge && (
                    <span
                        className="ml-auto rounded-full bg-[#E98735] px-2 py-0.5 text-[0.68rem] font-bold text-[#2B1A08] group-data-[collapsible=icon]:hidden"
                        aria-label={`${badge} en attente`}
                    >
                        {badge}
                    </span>
                )}
            </Link>
        </SidebarMenuButton>
    );
}

type Group = NonNullable<SharedData['navigation']>[number];

/**
 * A management section that folds (« Gestion des projets », « Gestion des partenaires »): the section row with its icon and
 * chevron, its pages indented below. Open by default; in the icon-only sidebar the pages show as plain icons instead.
 */
function FoldingSection({
    group,
    accent,
    isCurrent,
    badges,
}: {
    group: Group;
    accent: string;
    isCurrent: (item: { key: string }) => boolean;
    badges: Record<string, number>;
}) {
    const [open, setOpen] = useState(true);
    const current = group.items.some(isCurrent);

    return (
        <SidebarGroup className="mt-1 border-t border-[#EFEEEA] px-2 pb-1 pt-2 dark:border-white/10">
            <SidebarMenu className="gap-1">
                <Collapsible open={open} onOpenChange={setOpen} asChild>
                    <SidebarMenuItem className="group-data-[collapsible=icon]:hidden">
                        <CollapsibleTrigger asChild>
                            <SidebarMenuButton
                                aria-expanded={open}
                                className={cn(
                                    headerClass,
                                    'hover:bg-[#E9EDE7] hover:text-[#273142] dark:hover:bg-white/[0.09] dark:hover:text-white',
                                    current && 'text-[#1F6E4A] dark:text-[#8FE0B3]',
                                )}
                            >
                                <span aria-hidden className={cn('h-3 w-[3px] shrink-0 rounded-full', accent)} />
                                <span className="truncate">{group.group}</span>
                                <ChevronDown
                                    aria-hidden
                                    className={cn('ml-auto size-3.5 text-[#7B8494] transition-transform dark:text-white/45', !open && '-rotate-90')}
                                />
                            </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                            <SidebarMenuSub className="mx-0 mt-1 ml-1 gap-1 border-l-2 border-[#EDEFEA] px-0 py-0.5 pl-2 dark:border-white/10">
                                {group.items.map((item) => {
                                    const active = isCurrent(item);
                                    const ItemIcon = moduleIcon(item.key);
                                    return (
                                        <SidebarMenuSubItem key={item.key}>
                                            <SidebarMenuSubButton asChild isActive={active} className={navClass(false)}>
                                                <Link href={item.url} prefetch>
                                                    <ItemIcon aria-hidden className={cn('size-[1.15rem]', active && 'text-white')} />
                                                    <span className="truncate">{item.title}</span>
                                                    {!!badges[item.key] && (
                                                        <span className="ml-auto rounded-full bg-[#E98735] px-2 py-0.5 text-[0.68rem] font-bold text-[#2B1A08]">{badges[item.key]}</span>
                                                    )}
                                                </Link>
                                            </SidebarMenuSubButton>
                                        </SidebarMenuSubItem>
                                    );
                                })}
                            </SidebarMenuSub>
                        </CollapsibleContent>
                    </SidebarMenuItem>
                </Collapsible>
                {/* icon-only sidebar: sub-menus are hidden there, so the pages stay reachable as icons */}
                {group.items.map((item) => (
                    <SidebarMenuItem key={item.key} className="hidden group-data-[collapsible=icon]:block">
                        <NavLink
                            href={item.url}
                            title={item.title}
                            active={isCurrent(item)}
                            moduleKey={item.key}
                            badge={badges[item.key]}
                            alt={false}
                        />
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}
