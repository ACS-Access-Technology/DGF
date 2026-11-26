import { Counter } from '@/components/dgf/module-page';
import { Empty, PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router } from '@inertiajs/react';
import { Users } from 'lucide-react';
import { useState } from 'react';

type Row = {
    id: number;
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
    const update = (r: Row, status: Row['status']) => {
        let evidence = r.evidence ?? '';
        if (status === 'realisee' || status === 'abandonnee') {
            evidence = window.prompt(status === 'realisee' ? 'Preuve de réalisation (document, constat)' : 'Motif de l’abandon', evidence) ?? '';
            if (!evidence.trim()) return;
        }
        router.post(`/recommandations/${r.id}/suivi`, { status, evidence, responsible: r.responsible, due_on: r.dueOn }, { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Recommandations', href: '/recommandations' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={Users} title="Recommandations" meta="Recommandations des missions PTF et DSEPPP, audits et comités : porteur nommé, échéance, statut et preuve" />
                <div className="grid gap-4 sm:grid-cols-3">
                    <Counter label="Recommandations suivies" value={rows.length} />
                    <Counter label="En retard" value={rows.filter((r) => r.late).length} tone="danger" />
                    <Counter label="Mise en œuvre (IND-07)" value={rate === null ? 'Non calculable' : pct(rate)} tone="green" note="réalisées / formulées" />
                </div>
                <div className="flex gap-1.5" role="group" aria-label="Filtre">
                    {(['ouvertes', 'retard', 'toutes'] as const).map((f) => (
                        <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn('rounded-full px-3 py-1 text-xs font-semibold', filter === f ? 'bg-[#E98735] text-[#273142]' : 'bg-[#F1EFEA] text-dgf-muted dark:bg-white/10')}>
                            {f === 'ouvertes' ? 'Ouvertes' : f === 'retard' ? 'En retard' : 'Toutes'}
                        </button>
                    ))}
                </div>
                {shown.length === 0 ? (
                    <Empty>Aucune recommandation pour ce filtre.</Empty>
                ) : (
                    <ul className="dgf-panel divide-y divide-dgf-rule">
                        {shown.map((r) => (
                            <li key={r.id} className="grid gap-2 px-5 py-3 text-sm md:grid-cols-[minmax(0,1fr)_13rem_9rem_10rem] md:items-center">
                                <span className="min-w-0">
                                    {r.label}
                                    <span className="block text-xs text-dgf-muted">
                                        <Link href={`/projets/${r.project.id}`} className="dgf-link">
                                            {r.project.code}
                                        </Link>{' '}
                                        · {r.source ?? 'Source non renseignée'}
                                        {r.evidence && ` · ${r.status === 'abandonnee' ? 'motif' : 'preuve'} : ${r.evidence}`}
                                    </span>
                                </span>
                                <span className="text-xs">{r.responsible ?? 'Porteur non renseigné'}</span>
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
