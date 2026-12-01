import { confirmDialog } from '@/components/dgf/ask';
import { Btn } from '@/components/dgf/form';
import { Empty, Section, Tag } from '@/components/dgf/registre';
import { date, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router } from '@inertiajs/react';
import { ArrowRight, Hourglass } from 'lucide-react';

type Ano = { id: number; project: string; projectId: number; market: string; subject: string; authority: string; requested: string; elapsed: number; target: number; answered: boolean; decision: string | null; canAnswer?: boolean };
export type Focus = {
    // DSEPPP / DGF
    indicators?: { code: string; label: string; unit: string; value: string | null }[];
    regions?: { zone: string; projects: number; envelope: string }[];
    pending?: { label: string; count: number; href: string }[];
    // UGP
    conditions?: { id: number; project: string; projectId: number; title: string; responsible: string | null; due: string | null; late: boolean }[];
    anos?: Ano[];
    exemptions?: { id: number; reference: string; administration: string; status: string; late: boolean; blockers: number; projectId: number }[];
    reportDue?: string[];
    // PTF
    anoPending?: number;
    anoQueue?: Ano[];
    agreements?: { project: string; projectId: number; reference: string; currency: string; amount: string; rate: string | null; deadline: string | null }[];
    recommendations?: { id: number; project: string; label: string; responsible: string | null; due: string | null; late: boolean }[];
    // technical ministry
    field?: { id: number; code: string; title: string; eies: string; terrains: string; etudes: string; eiesSent: string | null }[];
    blockers?: { label: string; project: string; projectId: number; description: string; since: string }[];
    decisions?: { project: string; projectId: number; title: string; due: string | null; late: boolean }[];
};

const READINESS: Record<string, string> = { a_faire: 'À faire', en_cours: 'En cours', valide: 'Validé' };
const EXEMPTION: Record<string, string> = { constitution: 'En constitution', transmis: 'Transmis', instruction: 'En instruction', approuve: 'Approuvé', rejete: 'Rejeté' };
const DECISION: Record<string, string> = { favorable: 'Avis favorable', reserve: 'Avis avec réserves', defavorable: 'Avis défavorable' };

/** The block proper to each of the four dashboards (PROJECT_BASELINE § 3). */
export function DashboardFocus({ profile, focus }: { profile: string; focus: Focus }) {
    if (profile === 'ugp') return <UgpFocus focus={focus} />;
    if (profile === 'ptf') return <PtfFocus focus={focus} />;
    if (profile === 'ministere') return <MinistryFocus focus={focus} />;
    if (focus.indicators) return <DsepppFocus focus={focus} />;
    return null;
}

function indicatorValue(unit: string, value: string | null) {
    if (value === null) return 'Méthode à préciser';
    if (unit === 'devise') return `${moneyShort(value)} FCFA`;
    if (unit === 'jours') return `${value} j`;
    return pct(value);
}

function DsepppFocus({ focus }: { focus: Focus }) {
    return (
        <>
            <Section title="Les dix indicateurs communs" aside={<Link href="/indicateurs" className="dgf-link">Détail et historique</Link>}>
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                    {focus.indicators!.map((i) => (
                        <li key={i.code} className="rounded-[5px] bg-[#F4F5F7] px-3.5 py-3 dark:bg-white/5">
                            <span className="text-dgf-muted block text-[0.75rem] leading-tight">{i.label}</span>
                            <span className={cn('dgf-num mt-1 block text-lg font-extrabold tracking-[-0.02em]', i.value === null ? 'text-dgf-muted text-sm' : 'text-dgf-ink')}>
                                {indicatorValue(i.unit, i.value)}
                            </span>
                        </li>
                    ))}
                </ul>
            </Section>
            <div className="grid gap-5 lg:grid-cols-2">
                <Section title="Actions administratives en attente">
                    <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                        {focus.pending!.map((p) => (
                            <li key={p.label}>
                                <Link href={p.href} className="hover:bg-dgf-orange-wash flex items-center justify-between gap-3 rounded-lg py-2">
                                    <span>{p.label}</span>
                                    <b className={cn('dgf-num rounded-full px-2.5 py-0.5', p.count ? 'bg-[#FDECEA] text-[#B42318]' : 'bg-[#EAF5EE] text-[#1F6E4A]')}>{p.count}</b>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </Section>
                <Section title="Répartition géographique" aside={<Link href="/cartographie" className="dgf-link">Cartographie</Link>}>
                    {focus.regions!.length === 0 ? (
                        <Empty>Aucune région renseignée.</Empty>
                    ) : (
                        <ul className="grid gap-2 text-sm">
                            {focus.regions!.map((r) => (
                                <li key={r.zone} className="grid grid-cols-[minmax(0,1fr)_5rem_7rem] items-center gap-2">
                                    <span className="truncate">{r.zone}</span>
                                    <span className="text-dgf-muted text-xs">{r.projects} projet(s)</span>
                                    <span className="dgf-num text-right font-semibold">{moneyShort(r.envelope)} FCFA</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>
            </div>
        </>
    );
}

function AnoClock({ a }: { a: Ano }) {
    const ratio = Math.min(a.elapsed / a.target, 1.5);
    const late = !a.answered && a.elapsed > a.target;
    return (
        <span className="flex min-w-36 items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EFEEEA] dark:bg-white/10">
                <span className={cn('block h-full rounded-full', a.answered ? 'bg-[#27865B]' : late ? 'bg-[#B42318]' : 'bg-[#E98735]')} style={{ width: `${(ratio / 1.5) * 100}%` }} />
            </span>
            <span className={cn('dgf-num text-xs font-semibold whitespace-nowrap', late ? 'text-dgf-danger' : 'text-dgf-muted')}>
                {a.elapsed} j / {a.target} j
            </span>
        </span>
    );
}

export function AnoAnswer({ id }: { id: number }) {
    const answer = async (decision: string) =>
        (await confirmDialog({
            title: `Donner un avis « ${DECISION[decision]} » ?`,
            message: 'La réponse sera transmise à tous les acteurs du projet et ne pourra plus être modifiée.',
            confirmLabel: DECISION[decision],
            tone: decision === 'defavorable' ? 'danger' : decision === 'favorable' ? 'green' : 'primary',
        })) && router.post(`/ano/${id}/reponse`, { decision }, { preserveScroll: true });
    return (
        <span className="flex flex-wrap gap-1">
            <Btn variant="green" className="h-7 px-2.5 text-xs" onClick={() => answer('favorable')}>
                Favorable
            </Btn>
            <Btn variant="secondary" className="h-7 px-2.5 text-xs" onClick={() => answer('reserve')}>
                Avec réserves
            </Btn>
            <Btn variant="danger" className="h-7 px-2.5 text-xs" onClick={() => answer('defavorable')}>
                Défavorable
            </Btn>
        </span>
    );
}

function AnoList({ anos, answer }: { anos: Ano[]; answer?: boolean }) {
    if (anos.length === 0) return <Empty>Aucune demande d’ANO.</Empty>;
    return (
        <ul className="divide-dgf-rule -my-1 divide-y text-sm">
            {anos.map((a) => (
                <li key={a.id} className="grid gap-2 py-2.5 lg:grid-cols-[minmax(0,1fr)_12rem_auto] lg:items-center">
                    <span className="min-w-0">
                        <Link href={`/projets/${a.projectId}#marches`} className="text-dgf-ink hover:text-dgf-orange-ink font-semibold">
                            {a.project} · {a.market}
                        </Link>{' '}
                        {a.subject}
                        <span className="text-dgf-muted block text-xs">
                            Demandé le {date(a.requested)} · {a.authority === 'PTF' ? 'bailleur' : 'DGMP'}
                        </span>
                    </span>
                    <AnoClock a={a} />
                    {a.answered ? <Tag tone="done">{DECISION[a.decision ?? ''] ?? 'Répondu'}</Tag> : answer && a.canAnswer ? <AnoAnswer id={a.id} /> : <Tag tone="warn">En attente</Tag>}
                </li>
            ))}
        </ul>
    );
}

function UgpFocus({ focus }: { focus: Focus }) {
    return (
        <>
            {focus.reportDue!.length > 0 && (
                <Link href="/reporting" className="flex items-center justify-between gap-4 rounded-[5px] border border-[#F3B27A] bg-[#FFF4E8] p-5 dark:border-white/10 dark:bg-[#E98735]/15">
                    <span>
                        <span className="text-dgf-ink block font-serif text-xl font-bold">Rapport du mois à envoyer</span>
                        <span className="text-dgf-muted text-sm">Aucun rapport mensuel envoyé ce mois-ci pour {focus.reportDue!.join(', ')}.</span>
                    </span>
                    <ArrowRight className="text-dgf-orange-ink size-5 shrink-0" />
                </Link>
            )}
            <div className="grid gap-5 lg:grid-cols-2">
                <Section title="Conditions préalables en attente" aside={`${focus.conditions!.length}`}>
                    {focus.conditions!.length === 0 ? (
                        <Empty>Toutes les conditions préalables sont satisfaites.</Empty>
                    ) : (
                        <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                            {focus.conditions!.map((c) => (
                                <li key={c.id} className="py-2">
                                    <Link href={`/projets/${c.projectId}#demarrage`} className="text-dgf-ink hover:text-dgf-orange-ink">
                                        {c.title}
                                    </Link>
                                    <span className={cn('block text-xs', c.late ? 'text-dgf-danger font-semibold' : 'text-dgf-muted')}>
                                        {c.responsible ?? 'Responsable non renseigné'} · échéance {date(c.due)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>
                <Section title="Exonérations">
                    {focus.exemptions!.length === 0 ? (
                        <Empty>Aucun dossier d’exonération.</Empty>
                    ) : (
                        <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                            {focus.exemptions!.map((e) => (
                                <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                                    <Link href={`/projets/${e.projectId}#finances`} className="text-dgf-ink hover:text-dgf-orange-ink">
                                        <b>{e.reference}</b> · {e.administration}
                                    </Link>
                                    <span className="flex gap-1.5">
                                        {e.blockers > 0 && <Tag tone="danger">Blocage signalé</Tag>}
                                        <Tag tone={e.late ? 'danger' : e.status === 'approuve' ? 'done' : 'progress'}>{EXEMPTION[e.status] ?? e.status}</Tag>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>
            </div>
            <Section title="Marchés et ANO" aside={<span className="inline-flex items-center gap-1"><Hourglass className="size-3.5" /> délai cible 21 jours</span>}>
                <AnoList anos={focus.anos!} />
            </Section>
        </>
    );
}

function PtfFocus({ focus }: { focus: Focus }) {
    return (
        <>
            <Section title={`ANO en attente de votre réponse · ${focus.anoPending}`} aside={<span className="inline-flex items-center gap-1"><Hourglass className="size-3.5" /> délai cible 21 jours</span>}>
                <AnoList anos={focus.anoQueue!} answer />
            </Section>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <Section title="Conventions financées">
                    {focus.agreements!.length === 0 ? (
                        <Empty>Aucune convention.</Empty>
                    ) : (
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-dgf-line text-dgf-muted border-b text-left text-[0.68rem] uppercase">
                                    <th className="py-1.5 pr-3 font-semibold">Convention</th>
                                    <th className="py-1.5 pr-3 text-right font-semibold">Montant</th>
                                    <th className="py-1.5 pr-3 text-right font-semibold">Décaissé</th>
                                    <th className="py-1.5 font-semibold">Date limite</th>
                                </tr>
                            </thead>
                            <tbody className="divide-dgf-rule divide-y">
                                {focus.agreements!.map((a) => (
                                    <tr key={a.reference}>
                                        <td className="py-1.5 pr-3">
                                            <Link href={`/projets/${a.projectId}#finances`} className="text-dgf-ink hover:text-dgf-orange-ink font-semibold">
                                                {a.project}
                                            </Link>{' '}
                                            <span className="text-dgf-muted text-xs">{a.reference}</span>
                                        </td>
                                        <td className="dgf-num py-1.5 pr-3 text-right">
                                            {moneyShort(a.amount)} {a.currency === 'XOF' ? 'FCFA' : a.currency}
                                        </td>
                                        <td className="dgf-num py-1.5 pr-3 text-right font-semibold">{pct(a.rate)}</td>
                                        <td className="py-1.5">{date(a.deadline)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </Section>
                <Section title="Recommandations ouvertes" aside={<Link href="/recommandations" className="dgf-link">Registre</Link>}>
                    {focus.recommendations!.length === 0 ? (
                        <Empty>Aucune recommandation ouverte.</Empty>
                    ) : (
                        <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                            {focus.recommendations!.map((r) => (
                                <li key={r.id} className="py-2">
                                    {r.project} · {r.label}
                                    <span className={cn('block text-xs', r.late ? 'text-dgf-danger font-semibold' : 'text-dgf-muted')}>
                                        {r.responsible ?? 'Porteur non désigné'} · échéance {date(r.due)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>
            </div>
        </>
    );
}

function MinistryFocus({ focus }: { focus: Focus }) {
    const tone = (s: string) => (s === 'valide' ? 'text-dgf-green-ink' : 'text-dgf-orange-ink');
    return (
        <>
            <Section title="Formalités terrain" aside="études, EIES et libération des emprises">
                <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                    {focus.field!.map((p) => (
                        <li key={p.id} className="grid gap-1 py-2.5 md:grid-cols-[minmax(0,1fr)_10rem_10rem_12rem]">
                            <Link href={`/projets/${p.id}#maturite`} className="text-dgf-ink hover:text-dgf-orange-ink min-w-0 font-semibold">
                                {p.code} · {p.title}
                            </Link>
                            <span>
                                Études : <b className={tone(p.etudes)}>{READINESS[p.etudes] ?? p.etudes}</b>
                            </span>
                            <span>
                                EIES : <b className={tone(p.eies)}>{READINESS[p.eies] ?? p.eies}</b>
                            </span>
                            <span>
                                Emprises : <b className={tone(p.terrains)}>{READINESS[p.terrains] ?? p.terrains}</b>
                            </span>
                        </li>
                    ))}
                </ul>
            </Section>
            <div className="grid gap-5 lg:grid-cols-2">
                <Section title="Blocages appelant une action" aside={`${focus.blockers!.length}`}>
                    {focus.blockers!.length === 0 ? (
                        <Empty>Aucun blocage signalé.</Empty>
                    ) : (
                        <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                            {focus.blockers!.map((b, i) => (
                                <li key={i} className="py-2">
                                    <Link href={`/projets/${b.projectId}`} className="text-dgf-ink hover:text-dgf-orange-ink font-semibold">
                                        {b.project} · {b.label}
                                    </Link>
                                    <span className="text-dgf-muted block text-xs">
                                        {b.description} · depuis le {date(b.since)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>
                <Section title="Décisions attendues du ministère">
                    {focus.decisions!.length === 0 ? (
                        <Empty>Aucune condition en attente du ministère.</Empty>
                    ) : (
                        <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                            {focus.decisions!.map((d, i) => (
                                <li key={i} className="py-2">
                                    <Link href={`/projets/${d.projectId}#demarrage`} className="text-dgf-ink hover:text-dgf-orange-ink">
                                        {d.project} · {d.title}
                                    </Link>
                                    <span className={cn('block text-xs', d.late ? 'text-dgf-danger font-semibold' : 'text-dgf-muted')}>échéance {date(d.due)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>
            </div>
        </>
    );
}
