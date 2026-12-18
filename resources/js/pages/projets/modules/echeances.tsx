import { promptDialog } from '@/components/dgf/ask';
import { Btn } from '@/components/dgf/form';
import { Counter, ModulePage } from '@/components/dgf/module-page';
import { Empty, Section } from '@/components/dgf/registre';
import { date, dueIn, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router } from '@inertiajs/react';

type Row = {
    id: number;
    reference: string;
    donor: string | null;
    project: { id: number; code: string; title: string; status: string };
    deadline: string;
    months: number;
    tone: 'vert' | 'orange' | 'rouge';
    disbursedRate: number;
    remainingRate: number;
    prorogations: number;
};
type Request = {
    id: number;
    kind: 'suspension' | 'prorogation' | 'annulation';
    reason: string;
    effectiveOn: string;
    newDeadline: string | null;
    project: { id: number; code: string; title: string };
    requester: string | null;
    decision: 'validee' | 'rejetee' | null;
    decisionNote: string | null;
    decider: string | null;
    decidedAt: string | null;
    createdAt: string;
    documentId: number | null;
    canDecide: boolean;
    // hypothesis Q36: reasoned opinion of the DSEPPP before a prorogation is decided
    opinion: 'favorable' | 'defavorable' | null;
    opinionNote: string | null;
    opinionBy: string | null;
    opinionAt: string | null;
    canOpinion: boolean;
};

const TONE = { vert: 'bg-dgf-green-soft text-dgf-green-ink', orange: 'bg-dgf-orange-soft text-dgf-orange-ink', rouge: 'bg-dgf-danger-soft text-dgf-danger' };

/** Cofinancing copies the same disbursement deadline: one line per project and date. */
function groupByProjectDeadline(rows: Row[]) {
    const order: string[] = [];
    const map = new Map<string, { key: string; project: Row['project']; deadline: string; tone: Row['tone']; lines: Row[] }>();
    for (const row of rows) {
        const key = `${row.project.id}|${row.deadline}`;
        const group = map.get(key);
        if (!group) {
            order.push(key);
            map.set(key, { key, project: row.project, deadline: row.deadline, tone: row.tone, lines: [row] });
            continue;
        }
        if (row.tone === 'rouge' || (row.tone === 'orange' && group.tone === 'vert')) group.tone = row.tone;
        group.lines.push(row);
    }
    return order.map((key) => map.get(key)!);
}
const KIND = { suspension: 'Suspension', prorogation: 'Prorogation', annulation: 'Annulation' };

/** Exécuter: disbursement deadlines (green > 12 months, orange 6 to 12, red < 6) and status requests to validate (01 § 4.3, A09 to A11). */
export default function Echeances({ rows, requests }: { rows: Row[]; requests: Request[] }) {
    const groups = groupByProjectDeadline(rows);
    const pending = requests.filter((r) => r.decision === null);
    const decide = async (r: Request, approve: boolean) => {
        const what = `la ${KIND[r.kind].toLowerCase()} de ${r.project.code}`;
        const note = await promptDialog(
            approve
                ? { title: `Valider ${what} ?`, label: 'Observation', confirmLabel: 'Valider', tone: 'green' }
                : { title: `Rejeter ${what} ?`, label: 'Motif du rejet', required: true, confirmLabel: 'Rejeter', tone: 'danger' },
        );
        if (note === null) return;
        router.post(`/demandes-statut/${r.id}`, { decision: approve ? 'validee' : 'rejetee', note }, { preserveScroll: true });
    };
    const giveOpinion = async (r: Request, favorable: boolean) => {
        const note = await promptDialog({
            title: `Avis ${favorable ? 'favorable' : 'défavorable'} sur la prorogation de ${r.project.code} ?`,
            message: 'L’avis et son motif sont transmis à la personne qui décide et restent dans l’historique du projet.',
            label: 'Motif de l’avis',
            required: true,
            confirmLabel: 'Transmettre l’avis',
            tone: favorable ? 'green' : 'danger',
        });
        if (note === null) return;
        router.post(`/demandes-statut/${r.id}/avis`, { opinion: favorable ? 'favorable' : 'defavorable', note }, { preserveScroll: true });
    };

    return (
        <ModulePage module="echeances" title="Échéances et clôture" tab="Échéances et prorogations" meta="Dates limites de décaissement, reste à décaisser et demandes de suspension ou de prorogation">
            <div className="grid gap-4 sm:grid-cols-3">
                <Counter label="À moins de 6 mois" value={groups.filter((g) => g.tone === 'rouge').length} tone="danger" />
                <Counter label="Entre 6 et 12 mois" value={groups.filter((g) => g.tone === 'orange').length} tone="orange" />
                <Counter label="Demandes à valider" value={pending.length} tone={pending.length ? 'orange' : 'ink'} />
            </div>
            <Section title="Dates limites de décaissement">
                {groups.length === 0 ? (
                    <Empty>Aucune date limite saisie.</Empty>
                ) : (
                    <ul className="-my-1 divide-y divide-dgf-rule">
                        {groups.map((g) => {
                            const worst = g.lines.reduce((a, b) => (b.remainingRate > a.remainingRate ? b : a));
                            const same = g.lines.every((l) => l.disbursedRate === g.lines[0].disbursedRate);
                            return (
                                <li key={g.key} className="grid gap-2 py-3 text-sm md:grid-cols-[minmax(0,1fr)_12rem_14rem_8rem] md:items-center">
                                    <span className="min-w-0">
                                        <Link href={`/projets/${g.project.id}`} className="font-semibold hover:text-dgf-orange-ink">
                                            <span className="font-mono text-xs text-dgf-muted">{g.project.code}</span> {g.project.title}
                                        </Link>
                                        <span className="block text-xs text-dgf-muted">
                                            {g.lines.map((l) => `${l.reference} · ${l.donor ?? 'Bailleur non renseigné'}`).join(' ; ')}
                                            {g.lines.some((l) => l.prorogations > 0) && ` · ${g.lines.reduce((n, l) => n + l.prorogations, 0)} prorogation(s)`}
                                        </span>
                                    </span>
                                    <span className={cn('w-fit rounded-full px-2.5 py-0.5 text-xs font-bold', TONE[g.tone])}>
                                        {date(g.deadline)} · {dueIn(g.deadline)}
                                    </span>
                                    <span className="text-xs">
                                        {same ? (
                                            <>
                                                {pct(worst.disbursedRate)} décaissés · <b>{pct(worst.remainingRate)} restent</b>
                                            </>
                                        ) : (
                                            <>
                                                {pct(worst.disbursedRate)} décaissés sur {worst.reference} · <b>{pct(worst.remainingRate)} restent</b>
                                            </>
                                        )}
                                    </span>
                                    <span className="h-1.5 overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-white/10">
                                        <span className="block h-full rounded-full bg-[#E98735]" style={{ width: `${Math.min(worst.disbursedRate, 100)}%` }} />
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Section>
            <Section title="Suspensions, prorogations et annulations" aside="déclarées depuis la fiche projet, appliquées après validation ; une prorogation reçoit d’abord l’avis motivé de la DSEPPP">
                {requests.length === 0 ? (
                    <Empty>Aucune demande enregistrée.</Empty>
                ) : (
                    <ul className="-my-1 divide-y divide-dgf-rule">
                        {requests.map((r) => (
                            <li key={r.id} className="grid gap-2 py-3 text-sm md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                                <span className="min-w-0">
                                    <b>{KIND[r.kind]}</b> ·{' '}
                                    <Link href={`/projets/${r.project.id}`} className="dgf-link">
                                        {r.project.code}
                                    </Link>{' '}
                                    · effet le {date(r.effectiveOn)}
                                    {r.newDeadline && ` · nouvelle date limite ${date(r.newDeadline)}`}
                                    <span className="block text-xs text-dgf-muted">
                                        {r.reason} · déclarée par {r.requester ?? 'non renseigné'} le {date(r.createdAt)}
                                        {r.documentId && (
                                            <>
                                                {' · '}
                                                <a className="dgf-link" href={`/documents/${r.documentId}`}>
                                                    pièce justificative
                                                </a>
                                            </>
                                        )}
                                        {r.decision && ` · ${r.decision === 'validee' ? 'validée' : 'rejetée'} par ${r.decider} le ${date(r.decidedAt)}${r.decisionNote ? ` : ${r.decisionNote}` : ''}`}
                                    </span>
                                    {r.opinion && (
                                        <span className={cn('mt-1 block text-xs font-semibold', r.opinion === 'favorable' ? 'text-dgf-green-ink' : 'text-dgf-danger')}>
                                            Avis {r.opinion === 'favorable' ? 'favorable' : 'défavorable'} de {r.opinionBy ?? 'la DSEPPP'} le {date(r.opinionAt)}
                                            {r.opinionNote && <span className="font-normal text-dgf-muted"> : {r.opinionNote}</span>}
                                        </span>
                                    )}
                                </span>
                                {r.decision === null &&
                                    (r.canOpinion ? (
                                        <span className="flex gap-2">
                                            <Btn variant="secondary" className="h-8 px-3 text-xs" onClick={() => giveOpinion(r, false)}>
                                                Avis défavorable
                                            </Btn>
                                            <Btn variant="green" className="h-8 px-3 text-xs" onClick={() => giveOpinion(r, true)}>
                                                Avis favorable
                                            </Btn>
                                        </span>
                                    ) : r.canDecide ? (
                                        <span className="flex gap-2">
                                            <Btn variant="secondary" className="h-8 px-3 text-xs" onClick={() => decide(r, false)}>
                                                Rejeter
                                            </Btn>
                                            <Btn variant="green" className="h-8 px-3 text-xs" onClick={() => decide(r, true)}>
                                                Valider
                                            </Btn>
                                        </span>
                                    ) : (
                                        <span className="text-xs font-semibold text-dgf-orange-ink">
                                            {r.kind === 'prorogation' && !r.opinion ? 'Avis de la DSEPPP attendu' : 'En attente de décision'}
                                        </span>
                                    ))}
                            </li>
                        ))}
                    </ul>
                )}
            </Section>
        </ModulePage>
    );
}
