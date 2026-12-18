import AppLayout from '@/layouts/app-layout';
import { router } from '@inertiajs/react';

type Notification = { id: string; read_at: string | null; data: { title: string; body: string } };

export default function Notifications({ items }: { items: Notification[] }) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Notifications', href: '/notifications' }]}>
            <div className="flex flex-col gap-2 p-4">
                {items.map((item) => (
                    <button key={item.id} className="rounded-lg border bg-white px-4 py-3 text-left text-sm" onClick={() => router.post(`/notifications/${item.id}/lu`)}>
                        <strong>{item.data.title}</strong>
                        <p>{item.data.body}</p>
                        {!item.read_at && <span className="text-dgf-orange-ink text-xs font-semibold">Non lue</span>}
                    </button>
                ))}
                {items.length === 0 && <p className="text-dgf-muted text-sm">Aucune notification.</p>}
            </div>
        </AppLayout>
    );
}
