import { ModuleTabs } from '@/components/dgf/module-tabs';
import { PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { moduleIcon } from '@/lib/modules';
import { type ReactNode } from 'react';

/** Frame of a merged project module: header, the module's tabs, then the screen. */
export function ModulePage({
    module,
    title,
    tab,
    meta,
    actions,
    children,
}: {
    module: string;
    title: string;
    tab: string;
    meta?: ReactNode;
    actions?: ReactNode;
    children: ReactNode;
}) {
    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Projets', href: '/projets' },
                { title, href: '#' },
                { title: tab, href: '#' },
            ]}
        >
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={moduleIcon(module)} title={title} meta={meta} actions={actions} />
                <ModuleTabs module={module} />
                {children}
            </div>
        </AppLayout>
    );
}

/** A figure with its label, for the counters row of a module. */
export function Counter({
    label,
    value,
    note,
    tone = 'ink',
}: {
    label: string;
    value: ReactNode;
    note?: ReactNode;
    tone?: 'ink' | 'danger' | 'green' | 'orange';
}) {
    const color = { ink: 'text-dgf-ink', danger: 'text-dgf-danger', green: 'text-dgf-green-ink', orange: 'text-dgf-orange-ink' }[tone];
    return (
        <div className="dgf-panel min-w-0 p-4">
            <p className="text-dgf-muted text-[0.7rem] font-semibold tracking-wide uppercase">{label}</p>
            <p className={`dgf-num mt-1 font-serif text-2xl font-bold ${color}`}>{value}</p>
            {note && <p className="text-dgf-muted mt-1 text-xs">{note}</p>}
        </div>
    );
}
