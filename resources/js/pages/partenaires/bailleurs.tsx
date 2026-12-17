import { ModuleTabs } from '@/components/dgf/module-tabs';
import { Counter } from '@/components/dgf/module-page';
import { Empty, PageHead, Section, StatusPill } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { ChevronDown, Handshake } from 'lucide-react';
import { Fragment, useState } from 'react';

type Financing = { projectId: number; code: string; title: string; status: string; reference: string; type: string | null; amount: string; rate: string | null; deadline: string | null; blocked: number };
type Row = { donor: string; projects: number; agreements: number; amount: string; disbursed: string; rate: string | null; blocked: number; financings: Financing[] };

/**
 * « Partenaires › Bailleurs » (static mock-up, charge/bailleurs): the projects and financings of each donor of the scope,
 * the amount, what is disbursed since the origin and the expenditure files blocked. A co-financed project counts with each donor.
 */
export default function Bailleurs({ rows }: { rows: Row[] }) {
    const [open, setOpen] = useState<string | null>(null);
    const total = rows.reduce((t, r) => t + Number(r.amount), 0);
    const paid = rows.reduce((t, r) => t + Number(r.disbursed), 0);
    const projects = new Set(rows.flatMap((r) => r.financings.map((f) => f.projectId))).size;
    return (
        <AppLayout breadcrumbs={[{ title: 'Partenaires', href: '/partenaires' }, { title: 'Bailleurs', href: '/partenaires/bailleurs' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
                <PageHead icon={Handshake} title="Projets par bailleur" meta={`${rows.length} bailleur(s) financent les ${projects} projet(s) de votre périmètre · montants en FCFA`} />
                <ModuleTabs module="partenaires" />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Counter label="Bailleurs" value={rows.length} />
                    <Counter label="Financements" value={rows.reduce((t, r) => t + r.agreements, 0)} />
                    <Counter label="Montant des financements" value={`${moneyShort(String(total))} FCFA`} />
                    <Counter label="Décaissé depuis l’origine" value={total ? pct(String((paid / total) * 100), 1) : '—'} tone="green" note={`${moneyShort(String(paid))} FCFA versés aux projets`} />
                </div>
                <Section title="Les bailleurs" aside="cliquez sur un bailleur pour voir ses financements">
                    {rows.length === 0 ? (
                        <Empty>Aucun financement sur votre périmètre.</Empty>
                    ) : (
                        <div className="-mx-4 -my-3 overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="text-dgf-muted text-left text-xs">
                                    <tr className="border-b border-[#EFEEEA] dark:border-white/10">
                                        <th className="px-6 py-2.5 font-semibold">Bailleur</th>
                                        <th className="px-3 py-2.5 text-right font-semibold">Projets</th>
                                        <th className="px-3 py-2.5 text-right font-semibold">Financements</th>
                                        <th className="px-3 py-2.5 text-right font-semibold">Montant total, FCFA</th>
                                        <th className="px-3 py-2.5 font-semibold">Décaissé depuis l’origine</th>
                                        <th className="px-6 py-2.5 text-right font-semibold">Dossiers de dépense</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((r) => {
                                        const expanded = open === r.donor;
                                        return (
                                            <Fragment key={r.donor}>
                                                <tr className="border-b border-[#EFEEEA] dark:border-white/10">
                                                    <td className="px-6 py-3">
                                                        <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : r.donor)} className="text-dgf-ink flex items-center gap-2 text-left font-bold hover:text-[#9C5118]">
                                                            <ChevronDown className={cn('size-4 transition-transform', !expanded && '-rotate-90')} aria-hidden />
                                                            {r.donor}
                                                        </button>
                                                    </td>
                                                    <td className="dgf-num px-3 py-3 text-right">{r.projects}</td>
                                                    <td className="dgf-num px-3 py-3 text-right">{r.agreements}</td>
                                                    <td className="dgf-num px-3 py-3 text-right">{moneyShort(r.amount)}</td>
                                                    <td className="px-3 py-3">
                                                        <span className="flex items-center gap-2">
                                                            <span className="h-2 w-24 overflow-hidden rounded-full bg-[#E6E9E7] dark:bg-white/10" aria-hidden>
                                                                <span className="block h-full rounded-full bg-[#27865B]" style={{ width: `${Math.min(Number(r.rate ?? 0), 100)}%` }} />
                                                            </span>
                                                            <b className="dgf-num">{pct(r.rate, 0)}</b>
                                                            <span className="text-dgf-muted text-xs">{moneyShort(r.disbursed)}</span>
                                                        </span>
                                                    </td>
                                                    <td className={cn('px-6 py-3 text-right text-xs font-semibold', r.blocked ? 'text-[#C2560F]' : 'text-dgf-muted')}>{r.blocked ? `${r.blocked} bloqué(s)` : 'Aucun'}</td>
                                                </tr>
                                                {expanded &&
                                                    r.financings.map((f) => (
                                                        <tr key={`${r.donor}-${f.reference}`} className="border-b border-[#EFEEEA] bg-[#F7F8F7] text-xs dark:border-white/10 dark:bg-white/[0.03]">
                                                            <td className="py-2 pr-3 pl-12">
                                                                <Link href={`/projets/${f.projectId}`} className="text-dgf-ink font-semibold hover:text-[#9C5118]">
                                                                    <span className="text-dgf-muted font-mono">{f.code}</span> {f.title}
                                                                </Link>
                                                                <span className="text-dgf-muted block">
                                                                    {f.reference}
                                                                    {f.type && ` · ${f.type}`}
                                                                    {f.deadline && ` · date limite ${date(f.deadline)}`}
                                                                </span>
                                                            </td>
                                                            <td className="px-3 py-2 text-right" colSpan={2}>
                                                                <StatusPill status={f.status} />
                                                            </td>
                                                            <td className="dgf-num px-3 py-2 text-right">{moneyShort(f.amount)}</td>
                                                            <td className="dgf-num px-3 py-2">{pct(f.rate, 0)} décaissés</td>
                                                            <td className={cn('px-6 py-2 text-right font-semibold', f.blocked ? 'text-[#C2560F]' : 'text-dgf-muted')}>{f.blocked ? `${f.blocked} bloqué(s)` : 'Aucun'}</td>
                                                        </tr>
                                                    ))}
                                            </Fragment>
                                        );
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr className="text-dgf-ink font-bold">
                                        <td className="px-6 py-3">Ensemble du périmètre</td>
                                        <td className="dgf-num px-3 py-3 text-right">{projects}</td>
                                        <td className="dgf-num px-3 py-3 text-right">{rows.reduce((t, r) => t + r.agreements, 0)}</td>
                                        <td className="dgf-num px-3 py-3 text-right">{moneyShort(String(total))}</td>
                                        <td className="dgf-num px-3 py-3">{total ? pct(String((paid / total) * 100), 1) : '—'}</td>
                                        <td className="px-6 py-3 text-right text-xs">{rows.reduce((t, r) => t + r.blocked, 0)} bloqué(s)</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )}
                    <p className="text-dgf-muted mt-4 text-xs">Un projet cofinancé compte chez chacun de ses bailleurs, mais une seule fois dans le total. Annuaire et contacts des bailleurs : onglet « Acteurs ».</p>
                </Section>
            </div>
        </AppLayout>
    );
}
