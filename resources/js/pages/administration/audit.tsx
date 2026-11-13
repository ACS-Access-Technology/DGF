import AppLayout from '@/layouts/app-layout';

export default function Audit({ logs }: any) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Administration', href: '/administration' }, { title: 'Audit', href: '/administration/audit' }]}>
            <div className="p-4">
                <a className="text-sm" href="/administration/audit?export=csv">Exporter</a>
                <div className="mt-3 rounded-lg border bg-white">
                    {logs.data.map((log: any) => (
                        <p key={log.id} className="border-t px-3 py-2 text-sm first:border-0">{log.created_at} · {log.user?.email ?? 'système'} · {log.action}</p>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
