import { SelectInput, StatTile, Tabs } from '@/components/dgf/form';
import { ModulePage } from '@/components/dgf/module-page';
import { Empty, Section, StatusPill } from '@/components/dgf/registre';
import { FlashSuccess, StepRow, type StepRowData } from '@/components/dgf/steps';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { AlertTriangle, Check, Clock, ListChecks, Send } from 'lucide-react';
import { useMemo, useState } from 'react';

type Cell = { total: number; done: number; late: number; soon: number };
type ProjectLine = { id: number; code: string; title: string; status: string; current: number; cells: Cell[] };
type Lane = 'retard' | 'proche' | 'a_venir' | 'sans';

/** Suivi des étapes: every project against the seven steps, then the open activities to remind, most urgent first. */
const LIMIT = 10;

export default function Etapes({
    phases,
    actors,
    statuses,
    notice,
    projects,
    open,
    canUpdate,
    canRemind,
}: {
    phases: { key: string; label: string }[];
    actors: Record<string, string>;
    statuses: Record<string, string>;
    notice: number;
    projects: ProjectLine[];
    open: StepRowData[];
    canUpdate: boolean;
    canRemind: boolean;
}) {
    // the 10 most urgent of each tab (owner request of 02/12/2026): a short list to act on, not the whole programme
    const count = (s: Lane) => Math.min(open.filter((r) => r.state === s).length, LIMIT);
    const [lane, setLane] = useState<Lane>(count('retard') ? 'retard' : 'proche');
    const [actor, setActor] = useState('');
    const rows = useMemo(
        () =>
            open
                .filter((r) => r.state === lane && (!actor || (r.actor ?? '') === actor))
                .sort((a, b) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999'))
                .slice(0, LIMIT),
        [open, lane, actor],
    );
    const all = projects.flatMap((p) => p.cells);
    const total = all.reduce((n, c) => n + c.total, 0);
    const done = all.reduce((n, c) => n + c.done, 0);
    const reminders = open.reduce((n, r) => n + r.reminders, 0);
    const options = { actors, statuses, canUpdate, canRemind };

    return (
        <ModulePage
            module="etapes"
            title="Suivi des étapes"
            tab="Suivi des étapes"
            meta="Les sept étapes du cycle de vie de chaque projet, de la maturation à la clôture, avec l’acteur en charge et ses échéances"
        >
            <FlashSuccess />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatTile icon={AlertTriangle} tone="alert" label="Activités en retard" value={count('retard')} note="à relancer en priorité" />
                <StatTile icon={Clock} tone="orange" label={`Échéance sous ${notice} jours`} value={count('proche')} note="relancer avant le retard" />
                <StatTile icon={Send} tone="ink" label="Relances envoyées" value={reminders} note="sur les activités ouvertes" />
                <StatTile icon={Check} tone="green" label="Activités réalisées" value={total ? `${Math.round((done / total) * 100)} %` : '—'} note={`${done} sur ${total}`} />
            </div>

            <Section title="Vue d’ensemble du portefeuille" aside="Une ligne par projet, une colonne par étape : activités réalisées sur le total">
                {projects.length === 0 ? (
                    <Empty>Aucun projet dans votre périmètre.</Empty>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[980px] border-separate border-spacing-1 text-sm">
                            <thead>
                                <tr>
                                    <th scope="col" className="text-dgf-muted w-64 px-2 pb-2 text-left text-xs font-semibold">
                                        Projet
                                    </th>
                                    {phases.map((p, i) => (
                                        <th key={p.key} scope="col" className="text-dgf-muted px-1 pb-2 text-center text-xs font-semibold">
                                            <span className="text-dgf-ink block font-bold">{i + 1}</span>
                                            {p.label}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {projects.map((p) => (
                                    <tr key={p.id}>
                                        <th scope="row" className="px-2 py-1 text-left font-normal">
                                            <Link href={`/projets/${p.id}#etapes`} className="group block min-w-0">
                                                <span className="text-dgf-muted font-mono text-xs">{p.code}</span>{' '}
                                                <span className="text-dgf-ink group-hover:text-dgf-orange-ink font-semibold">{p.title}</span>
                                            </Link>
                                            <StatusPill status={p.status} className="mt-1" />
                                        </th>
                                        {p.cells.map((c, i) => (
                                            <PhaseCell key={i} cell={c} current={i === p.current} future={i > p.current} />
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <p className="text-dgf-muted mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                            <Legend className="bg-[#27865B]" text="Étape achevée" />
                            <Legend className="bg-[#E98735]" text="Étape en cours" />
                            <Legend className="bg-[#B42318]" text="Activité en retard" />
                            <Legend className="bg-[#F1EFEA] ring-1 ring-[#E8E7E3]" text="Étape à venir" />
                        </p>
                    </div>
                )}
            </Section>

            <Section title="Activités à suivre et à relancer" aside="Les 10 activités les plus urgentes de chaque onglet">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <Tabs<Lane>
                        label="Urgence"
                        value={lane}
                        onChange={setLane}
                        tabs={[
                            { key: 'retard', label: 'En retard', icon: AlertTriangle, count: count('retard') },
                            { key: 'proche', label: `Sous ${notice} jours`, icon: Clock, count: count('proche') },
                            { key: 'a_venir', label: 'Plus tard', count: count('a_venir') },
                            { key: 'sans', label: 'Sans échéance', icon: ListChecks, count: count('sans') },
                        ]}
                    />
                    <label className="flex items-center gap-2 text-sm">
                        <span className="text-dgf-muted">Acteur</span>
                        <SelectInput value={actor} onChange={(e) => setActor(e.target.value)} className="w-52">
                            <option value="">Tous les acteurs</option>
                            {Object.entries(actors).map(([k, v]) => (
                                <option key={k} value={k}>
                                    {v}
                                </option>
                            ))}
                        </SelectInput>
                    </label>
                </div>
                {rows.length === 0 ? (
                    <Empty>{lane === 'retard' ? 'Aucune activité en retard : rien à relancer.' : 'Aucune activité dans cette catégorie.'}</Empty>
                ) : (
                    <ul className="grid gap-2">
                        {rows.map((r) => (
                            <StepRow key={r.id} step={r} options={options} showProject />
                        ))}
                    </ul>
                )}
            </Section>
        </ModulePage>
    );
}

function PhaseCell({ cell, current, future }: { cell: Cell; current: boolean; future: boolean }) {
    const complete = cell.total > 0 && cell.done === cell.total;
    const label = `${cell.done} sur ${cell.total} réalisées${cell.late ? `, ${cell.late} en retard` : ''}${cell.soon ? `, ${cell.soon} à échéance proche` : ''}`;
    return (
        <td
            title={label}
            className={cn(
                'relative h-14 rounded-xl px-2 text-center align-middle',
                complete
                    ? 'bg-dgf-green-soft text-dgf-green-ink dark:bg-[#27865B]/20'
                    : current
                      ? 'bg-dgf-orange-wash text-dgf-orange-ink ring-2 ring-[#E98735]'
                      : future
                        ? 'text-dgf-muted bg-[#F7F6F3] dark:bg-white/5'
                        : 'bg-dgf-orange-wash/60 text-dgf-orange-ink',
            )}
        >
            <span className="sr-only">{label}</span>
            <span aria-hidden className="dgf-num block text-sm font-bold">
                {complete ? <Check className="mx-auto size-4" /> : `${cell.done}/${cell.total}`}
            </span>
            {!complete && !future && (
                <span aria-hidden className="mx-auto mt-1 block h-1 w-10 overflow-hidden rounded-full bg-white/80 dark:bg-white/10">
                    <span className="block h-full rounded-full bg-[#E98735]" style={{ width: `${cell.total ? (cell.done / cell.total) * 100 : 0}%` }} />
                </span>
            )}
            {cell.late > 0 && (
                <span aria-hidden className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-[#B42318] text-[0.65rem] font-bold text-white">
                    {cell.late}
                </span>
            )}
        </td>
    );
}

function Legend({ className, text }: { className: string; text: string }) {
    return (
        <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2.5 rounded-full', className)} />
            {text}
        </span>
    );
}
