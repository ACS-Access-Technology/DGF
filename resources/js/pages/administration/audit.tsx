import AppLayout from '@/layouts/app-layout';

type Log = { id: number; created_at: string; action: string; user: { email: string } | null };

export default function Audit({ logs }: { logs: { data: Log[] } }) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Administration', href: '/administration' }, { title: 'Audit', href: '/administration/audit' }]}>
            <div className="p-4">
                <a className="text-sm" href="/administration/audit?export=csv">Exporter</a>
                <div className="mt-3 rounded-lg border bg-white">
                    {logs.data.map((log) => (
                        <p key={log.id} className="border-t px-3 py-2 text-sm first:border-0">{log.created_at} · {log.user?.email ?? 'système'} · {log.action}</p>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
