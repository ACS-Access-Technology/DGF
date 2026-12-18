import { AlertCard, type AlertCardData } from '@/components/dgf/alert-card';
import { LEVEL, type Level } from '@/components/dgf/attention';
import { SelectInput, Tabs } from '@/components/dgf/form';
import { cn } from '@/lib/utils';
import { Empty, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { BellRing, Check } from 'lucide-react';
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
    category: string | null;
    recommended: string | null;
    quick: { label: string; href: string } | null;
    history: { at: string; label: string }[];
    escalation: AlertCardData['escalation'];
    canEscalate: boolean;
    canAnswer: boolean;
};

const ORDER: Record<Level, number> = { critique: 0, haute: 1, moyenne: 2, info: 3 };

function collapse(rows: AlertRow[]): AlertRow[] {
    const seen = new Set<string>();
    return rows.filter((a) => {
        const key = `${a.project?.id ?? 0}|${a.subject}|${a.message}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

export default function Alerts({ alerts: source }: { alerts: AlertRow[] }) {
    const alerts = collapse(source);
    const [tab, setTab] = useState<'ouvertes' | 'escalades' | 'traitee'>('ouvertes');
    const [level, setLevel] = useState<Level | null>(null);
    const [category, setCategory] = useState<string>('');
    const open = alerts.filter((a) => a.status !== 'traitee');
    const categories = [...new Set(alerts.map((a) => a.category).filter(Boolean))] as string[];
    const pool = open.filter((a) => !category || a.category === category);
    // severity first, then the oldest
    // escalations still waiting for the hierarchy's follow-up (hypothesis Q35)
    const escalated = pool.filter((a) => a.escalation && !a.escalation.answer);
    const shown = (tab === 'ouvertes' ? pool : tab === 'escalades' ? escalated : alerts.filter((a) => a.status === 'traitee' && (!category || a.category === category)))
        .filter((a) => !level || a.level === level)
        .sort((a, b) => ORDER[a.level] - ORDER[b.level] || String(a.since).localeCompare(String(b.since)));
    const count = (l: Level) => pool.filter((a) => a.level === l).length;

    return (
        <AppLayout breadcrumbs={[{ title: 'Centre d’alertes', href: '/alertes' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
                <PageHead
                    icon={BellRing}
                    title="Centre d’alertes"
                    meta={`${pool.length} alerte${pool.length > 1 ? 's' : ''} ouverte${pool.length > 1 ? 's' : ''} : ${count('critique')} critique(s), ${count('haute')} haute(s), ${count('moyenne')} moyenne(s), ${count('info')} information(s)`}
                />
                {/* severity filter: one tinted tile per level, its colour scaled to the gravity, the count in large type */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label="Filtrer par gravité">
                    {(['critique', 'haute', 'moyenne', 'info'] as Level[]).map((l) => {
                        const Icon = LEVEL[l].icon;
                        const on = level === l;
                        return (
                            <button
                                key={l}
                                type="button"
                                aria-pressed={on}
                                onClick={() => setLevel(on ? null : l)}
                                className={cn(
                                    'group relative flex items-center gap-3 overflow-hidden rounded-2xl! border p-4 text-left transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-14px_rgba(39,49,66,0.5)] focus-visible:ring-4 focus-visible:ring-[#E98735]/30 focus-visible:outline-none motion-reduce:hover:translate-y-0',
                                    on ? LEVEL[l].chip : LEVEL[l].card,
                                )}
                            >
                                <span aria-hidden className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', on ? 'bg-white/25' : LEVEL[l].badge)}>
                                    {on ? <Check className="size-5" /> : <Icon className="size-5" />}
                                </span>
                                <span className="min-w-0">
                                    <span className={cn('dgf-num block font-serif text-2xl leading-none font-bold', !on && 'text-dgf-ink')}>{count(l)}</span>
                                    <span className={cn('mt-1 block text-xs font-semibold', !on && 'text-dgf-muted')}>
                                        {LEVEL[l].label}
                                        {on ? ' · filtre actif' : ''}
                                    </span>
                                </span>
                            </button>
                        );
                    })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Tabs<'ouvertes' | 'escalades' | 'traitee'>
                        label="Statut des alertes"
                        value={tab}
                        onChange={setTab}
                        tabs={[
                            { key: 'ouvertes', label: 'Ouvertes', count: pool.length },
                            { key: 'escalades', label: 'Escalades en attente', count: escalated.length },
                            { key: 'traitee', label: 'Traitées', count: alerts.length - open.length },
                        ]}
                    />
                    <label className="flex items-center gap-2 text-sm">
                        <span className="text-dgf-muted font-semibold">Catégorie</span>
                        <SelectInput aria-label="Filtrer par catégorie" value={category} onChange={(e) => setCategory(e.target.value)} className="w-64">
                            <option value="">Toutes les catégories</option>
                            {categories.map((c) => (
                                <option key={c} value={c}>
                                    {c}
                                </option>
                            ))}
                        </SelectInput>
                    </label>
                </div>
                <div className="flex flex-col gap-3">
                    {shown.length === 0 ? (
                        <Empty>
                            {tab === 'ouvertes' ? 'Aucune alerte ouverte : les échéances de votre périmètre sont tenues.' : tab === 'escalades' ? 'Aucune escalade en attente de suite.' : 'Aucune alerte traitée.'}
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
                                    category: a.category,
                                    recommended: a.recommended,
                                    quick: a.quick,
                                    history: a.history,
                                    escalation: a.escalation,
                                    canEscalate: a.canEscalate,
                                    canAnswer: a.canAnswer,
                                }}
                            />
                        ))
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
