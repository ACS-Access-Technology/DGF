import { promptDialog } from '@/components/dgf/ask';
import { FilterChip } from '@/components/dgf/form';
import { Counter } from '@/components/dgf/module-page';
import { ModuleTabs } from '@/components/dgf/module-tabs';
import { Empty, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router } from '@inertiajs/react';
import { Users } from 'lucide-react';
import { useState } from 'react';

type Row = {
    id: number;
    reference: string;
    priority: string;
    history: { at: string; label: string }[];
    project: { id: number; code: string; title: string };
    source: string | null;
    label: string;
    responsible: string | null;
    dueOn: string | null;
    status: 'non_demarree' | 'en_cours' | 'realisee' | 'abandonnee';
    evidence: string | null;
    late: boolean;
};

const STATUS = { non_demarree: 'Non démarrée', en_cours: 'En cours', realisee: 'Réalisée', abandonnee: 'Abandonnée' };

/** Responsabiliser: every recommendation with a named owner, a due date, a status and its proof (01 § 3.2, indicator 7, alert A13). */
export default function Recommandations({ rows, rate, canUpdate }: { rows: Row[]; rate: number | null; canUpdate: boolean }) {
    const [filter, setFilter] = useState<'toutes' | 'retard' | 'ouvertes'>('ouvertes');
    const shown = rows.filter((r) => (filter === 'retard' ? r.late : filter === 'ouvertes' ? !['realisee', 'abandonnee'].includes(r.status) : true));
    const update = async (r: Row, status: Row['status']) => {
        let evidence: string | null = r.evidence ?? '';
        if (status === 'realisee' || status === 'abandonnee') {
            evidence = await promptDialog(
                status === 'realisee'
                    ? { title: 'Marquer la recommandation comme réalisée', label: 'Preuve de réalisation (document, constat)', required: true, defaultValue: evidence, confirmLabel: 'Enregistrer', tone: 'green' }
                    : { title: 'Abandonner la recommandation ?', label: 'Motif de l’abandon', required: true, defaultValue: evidence, confirmLabel: 'Abandonner', tone: 'danger' },
            );
            if (evidence === null) return;
        }
        router.post(`/recommandations/${r.id}/suivi`, { status, evidence, responsible: r.responsible, due_on: r.dueOn }, { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Recommandations', href: '/recommandations' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
                <PageHead icon={Users} title="Recommandations" meta="Recommandations des missions PTF et DSEPPP, audits et comités : porteur nommé, échéance, statut et preuve" />
                <ModuleTabs module="partenaires" />
                <div className="grid gap-4 sm:grid-cols-3">
                    <Counter label="Recommandations suivies" value={rows.length} />
                    <Counter label="En retard" value={rows.filter((r) => r.late).length} tone="danger" />
                    <Counter label="Mise en œuvre (IND-07)" value={rate === null ? 'Non calculable' : pct(rate)} tone="green" note="réalisées / formulées" />
                </div>
                <div className="flex gap-1.5" role="group" aria-label="Filtre">
                    {(['ouvertes', 'retard', 'toutes'] as const).map((f) => (
                        <FilterChip key={f} active={filter === f} onClick={() => setFilter(f)}>
                            {f === 'ouvertes' ? 'Ouvertes' : f === 'retard' ? 'En retard' : 'Toutes'}
                        </FilterChip>
                    ))}
                </div>
                {shown.length === 0 ? (
                    <Empty>Aucune recommandation pour ce filtre.</Empty>
                ) : (
                    <ul className="dgf-panel divide-y divide-dgf-rule">
                        {shown.map((r) => (
                            <li key={r.id} className="grid gap-2 px-5 py-3 text-sm md:grid-cols-[minmax(0,1fr)_13rem_9rem_10rem] md:items-center">
                                <span className="min-w-0">
                                    <span className="mr-2 font-mono text-xs font-semibold text-[#9C5118] dark:text-[#F6B47A]">{r.reference}</span>
                                    {r.priority === 'haute' && <span className="mr-2 rounded-full bg-[#FDECEA] px-2 py-0.5 text-[0.65rem] font-bold text-[#B42318]">Priorité haute</span>}
                                    {r.label}
                                    <span className="block text-xs text-dgf-muted">
                                        <Link href={`/projets/${r.project.id}`} className="dgf-link">
                                            {r.project.code}
                                        </Link>{' '}
                                        · {r.source ?? 'Source non renseignée'}
                                        {r.evidence && ` · ${r.status === 'abandonnee' ? 'motif' : 'preuve'} : ${r.evidence}`}
                                    </span>
                                    <details className="text-xs text-dgf-muted">
                                        <summary className="cursor-pointer">Historique ({r.history.length})</summary>
                                        <ol className="mt-1 grid gap-0.5 pl-4">
                                            {r.history.map((h, i) => (
                                                <li key={i}>
                                                    {date(h.at)} · {h.label}
                                                </li>
                                            ))}
                                        </ol>
                                    </details>
                                </span>
                                <span className={cn('text-xs', !r.responsible && 'font-semibold text-dgf-danger')}>{r.responsible ?? 'Porteur à désigner'}</span>
                                <span className={cn('text-xs', r.late ? 'font-semibold text-dgf-danger' : 'text-dgf-muted')}>{r.dueOn ? `échéance ${date(r.dueOn)}` : 'Échéance non renseignée'}</span>
                                <select
                                    aria-label="Statut de la recommandation"
                                    disabled={!canUpdate}
                                    value={r.status}
                                    onChange={(e) => update(r, e.target.value as Row['status'])}
                                    className="rounded-md border border-dgf-line px-2 py-1 text-xs dark:bg-transparent"
                                >
                                    {Object.entries(STATUS).map(([k, l]) => (
                                        <option key={k} value={k}>
                                            {l}
                                        </option>
                                    ))}
                                </select>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </AppLayout>
    );
}
