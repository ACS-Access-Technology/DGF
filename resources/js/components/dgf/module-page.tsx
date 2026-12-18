import { ModuleTabs } from '@/components/dgf/module-tabs';
import { PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { moduleIcon } from '@/lib/modules';
import { type ReactNode } from 'react';

// screens shown as tabs of « Projets » (config/dgf.php › module_tabs.projets)
const PROJECT_SCREENS = ['etapes', 'preparation', 'financement', 'exonerations', 'echeances', 'timeline'];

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
            breadcrumbs={[{ title: 'Projets', href: '/projets' }, { title, href: '#' }, ...(tab === title ? [] : [{ title: tab, href: '#' }])]}
        >
            <div className="mx-auto flex w-full min-w-0 max-w-[1400px] flex-col gap-3 px-4 py-3 md:px-5 md:py-4 [&>*]:min-w-0">
                <PageHead icon={moduleIcon(module)} title={title} meta={meta} actions={actions} />
                {PROJECT_SCREENS.includes(module) && <ModuleTabs module="projets" />}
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
    children,
}: {
    label: string;
    value: ReactNode;
    note?: ReactNode;
    tone?: 'ink' | 'danger' | 'green' | 'orange';
    children?: ReactNode;
}) {
    const color = { ink: 'text-dgf-ink', danger: 'text-dgf-danger', green: 'text-dgf-green-ink', orange: 'text-dgf-orange-ink' }[tone];
    return (
        <div className="dgf-panel min-w-0 p-4">
            <p className="text-dgf-muted text-[0.8rem] font-semibold">{label}</p>
            <p className={`dgf-num mt-1 text-2xl font-extrabold tracking-[-0.02em] ${color}`}>{value}</p>
            {children}
            {note && <p className="text-dgf-muted mt-1 text-xs">{note}</p>}
        </div>
    );
}
