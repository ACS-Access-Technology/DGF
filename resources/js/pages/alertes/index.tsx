import { AlertCard } from '@/components/dgf/alert-card';
import { LEVEL, type Level } from '@/components/dgf/attention';
import { Tabs } from '@/components/dgf/form';
import { Empty, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { BellRing } from 'lucide-react';
import { useState } from 'react';

type AlertRow = {
    id: number;
    subject: string;
    message: string;
    status: 'nouvelle' | 'prise_en_compte' | 'traitee';
    module: string | null;
    level: Level;
    responsible: string | null;
    actionDue: string | null;
    project: { id: number; code: string; title: string } | null;
    since: string | null;
    remindedAt: string | null;
    closingComment: string | null;
};

const ORDER: Record<Level, number> = { critique: 0, haute: 1, moyenne: 2, info: 3 };

export default function Alerts({ alerts }: { alerts: AlertRow[] }) {
    const [tab, setTab] = useState<'ouvertes' | 'traitee'>('ouvertes');
    const [level, setLevel] = useState<Level | null>(null);
    const open = alerts.filter((a) => a.status !== 'traitee');
    // severity first, then the oldest (01 § 5.2)
    const shown = (tab === 'ouvertes' ? open : alerts.filter((a) => a.status === 'traitee'))
        .filter((a) => !level || a.level === level)
        .sort((a, b) => ORDER[a.level] - ORDER[b.level] || String(a.since).localeCompare(String(b.since)));
    const count = (l: Level) => open.filter((a) => a.level === l).length;

    return (
        <AppLayout breadcrumbs={[{ title: 'Alertes', href: '/alertes' }]}>
            <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead
                    icon={BellRing}
                    title="Alertes"
                    meta={`${open.length} alerte${open.length > 1 ? 's' : ''} ouverte${open.length > 1 ? 's' : ''} : ${count('critique')} critique(s), ${count('haute')} haute(s), ${count('moyenne')} moyenne(s), ${count('info')} information(s)`}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Tabs<'ouvertes' | 'traitee'>
                        label="Statut des alertes"
                        value={tab}
                        onChange={setTab}
                        tabs={[
                            { key: 'ouvertes', label: 'Ouvertes', count: open.length },
                            { key: 'traitee', label: 'Traitées', count: alerts.length - open.length },
                        ]}
                    />
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par gravité">
                        {(['critique', 'haute', 'moyenne', 'info'] as Level[]).map((l) => (
                            <button
                                key={l}
                                type="button"
                                aria-pressed={level === l}
                                onClick={() => setLevel(level === l ? null : l)}
                                className={`rounded-full px-3 py-1 text-xs font-bold ${LEVEL[l].badge} ${level === l ? 'ring-dgf-ink/40 ring-2' : ''}`}
                            >
                                {LEVEL[l].label} · {count(l)}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="flex min-w-0 flex-col gap-3">
                    {shown.length === 0 ? (
                        <Empty>
                            {tab === 'ouvertes' ? 'Aucune alerte ouverte : les échéances de votre périmètre sont tenues.' : 'Aucune alerte traitée.'}
                        </Empty>
                    ) : (
                        shown.map((a) => (
                            <AlertCard
                                key={a.id}
                                a={{
                                    alertId: a.id,
                                    level: a.level,
                                    title: a.subject,
                                    detail: a.message,
                                    responsible: a.responsible,
                                    actionDue: a.actionDue,
                                    module: a.module,
                                    href: a.project ? `/projets/${a.project.id}` : null,
                                    project: a.project,
                                    status: a.status,
                                    remindedAt: a.remindedAt,
                                    closingComment: a.closingComment,
                                }}
                            />
                        ))
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
