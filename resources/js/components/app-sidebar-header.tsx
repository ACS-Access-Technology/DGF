import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type BreadcrumbItem as BreadcrumbItemType, type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { FormEvent, useState } from 'react';

export function AppSidebarHeader({ breadcrumbs = [] }: { breadcrumbs?: BreadcrumbItemType[] }) {
    const { unreadNotifications, announcement } = usePage<SharedData>().props;
    const [q, setQ] = useState('');

    const search = (event: FormEvent) => {
        event.preventDefault();
        window.location.href = `/recherche?q=${encodeURIComponent(q)}`;
    };

    return (
        <header className="border-sidebar-border/50 flex shrink-0 flex-col border-b bg-white">
            {announcement && (
                <div className="bg-dgf-orange-soft text-dgf-ink px-6 py-2 text-sm">
                    <strong>{announcement.title}.</strong> {announcement.body}
                </div>
            )}
            <div className="flex h-14 items-center gap-3 px-4">
                <SidebarTrigger className="-ml-1" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
                <form onSubmit={search} className="ml-auto hidden md:block">
                    <label className="sr-only" htmlFor="global-search">
                        Recherche
                    </label>
                    <input
                        id="global-search"
                        value={q}
                        onChange={(event) => setQ(event.target.value)}
                        placeholder="Rechercher un projet ou un document"
                        className="border-dgf-line focus:ring-dgf-orange h-9 w-72 rounded-md border bg-white px-3 text-sm outline-none focus:ring-2"
                    />
                </form>
                <Link href="/notifications" className="text-dgf-ink relative text-sm font-medium">
                    Notifications
                    {unreadNotifications > 0 && (
                        <span className="bg-dgf-orange ml-1 rounded-full px-1.5 text-xs text-white">{unreadNotifications}</span>
                    )}
                </Link>
            </div>
        </header>
    );
}
