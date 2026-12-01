import { Btn, Field, SelectInput, TextInput } from '@/components/dgf/form';
import { Empty, PageHead, Section } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, moneyShort } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import { Download, Eye, FileBarChart, FileSpreadsheet, FileText } from 'lucide-react';
import { useState } from 'react';

type Activity = { id: number; title: string; responsible: string | null; due_on: string | null; forecast_amount: string; actual_amount: string; physical_rate: string | null };
type EntryProject = {
    id: number;
    code: string;
    title: string;
    ptba: { year: number; activities: Activity[] } | null;
    anos: { id: number; label: string; authority: string; elapsed: number; target: number }[];
    exemptions: { id: number; label: string }[];
    last: { period: string; submitted_at: string | null } | null;
};
type Props = {
    period: string;
    entry: EntryProject[];
    formats: Record<string, string>;
    history: { id: number; at: string; key: string | null; format: string; type: string }[];
    declarations: { period: string; rows: { id: number; code: string; title: string; receivedAt: string | null; lastPeriod: string | null }[] } | null;
};

const DESCRIPTION: Record<string, string> = {
    dseppp: 'Dix indicateurs communs et situation des projets par statut',
    bailleur: 'Projets regroupés par bailleur, avec la part de chaque financement',
    ministere: 'Projets regroupés par ministère de tutelle',
};
const TYPE: Record<string, string> = { pdf: 'PDF à imprimer', csv: 'Tableur (CSV)' };
const GROUP: Record<string, string> = { dseppp: 'statut', bailleur: 'bailleur', ministere: 'ministère de tutelle' };

/** Parts of each provisional template, in the order of the document (ReportingController::export). */
const PARTS = (key: string, today: string) => [
    ...(key === 'dseppp' ? [{ part: 'Indicateurs communs du portefeuille', reads: 'Les dix indicateurs, avec leur valeur', source: 'Plateforme', at: today }] : []),
    {
        part: `Projets par ${GROUP[key]}`,
        reads: 'Statut, financement, décaissé, taux de décaissement, exécution physique, date limite',
        source: 'Conventions et déclarations des UGP',
        at: today,
    },
    { part: 'Alertes de chaque projet', reads: 'Causes des retards et points à surveiller', source: 'Plateforme', at: today },
];

/** « Produire un rapport » of the static mock-up: the template, the format, a preview, and what the report contains. */
function ReportBuilder({ formats }: { formats: Record<string, string> }) {
    const keys = Object.keys(formats);
    const [key, setKey] = useState(keys[0]);
    const [type, setType] = useState<'pdf' | 'csv'>('pdf');
    const [preview, setPreview] = useState(false);
    const today = new Date().toLocaleDateString('fr-FR');
    const href = `/reporting/${key}${type === 'csv' ? '?type=csv' : ''}`;
    return (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <Section title="Produire un rapport" aside="modèles provisoires">
                <fieldset className="grid gap-2">
                    <legend className="text-dgf-muted mb-1.5 text-xs font-semibold">Rapport</legend>
                    {keys.map((k) => (
                        <label
                            key={k}
                            className={cn(
                                'flex cursor-pointer items-start gap-3 rounded-[5px] border px-4 py-3',
                                key === k ? 'border-[#27865B] bg-[#EAF5EE] dark:bg-[#27865B]/15' : 'border-[#DFE2E7] bg-white dark:border-white/10 dark:bg-white/5',
                            )}
                        >
                            <input type="radio" name="report" className="mt-1 accent-[#27865B]" checked={key === k} onChange={() => setKey(k)} />
                            <span>
                                <b className="text-dgf-ink block text-sm">{formats[k]}</b>
                                <small className="text-dgf-muted block text-xs">{DESCRIPTION[k]}</small>
                            </span>
                        </label>
                    ))}
                </fieldset>
                <fieldset className="mt-4 flex flex-wrap gap-2">
                    <legend className="text-dgf-muted mb-1.5 text-xs font-semibold">Format</legend>
                    {(['pdf', 'csv'] as const).map((t) => (
                        <label key={t} className={cn('flex cursor-pointer items-center gap-2 rounded-[5px] border px-3 py-2 text-sm', type === t ? 'border-[#27865B] bg-[#EAF5EE] font-semibold dark:bg-[#27865B]/15' : 'border-[#DFE2E7] dark:border-white/10')}>
                            <input type="radio" name="type" className="accent-[#27865B]" checked={type === t} onChange={() => setType(t)} />
                            {TYPE[t]}
                        </label>
                    ))}
                </fieldset>
                <div className="mt-5 flex flex-wrap gap-2">
                    <a href={href} target={type === 'pdf' ? '_blank' : undefined} rel="noopener" className="dgf-btn inline-flex h-10 items-center gap-2 bg-[#E98735] px-4 text-sm font-bold text-[#273142]">
                        {type === 'pdf' ? <FileText className="size-4" /> : <FileSpreadsheet className="size-4" />} Produire le rapport
                    </a>
                    {type === 'pdf' && (
                        <a href={`/reporting/${key}?telecharger=1`} className="dgf-btn inline-flex h-10 items-center gap-2 border border-[#DFE2E7] bg-white px-4 text-sm font-semibold dark:bg-white/5">
                            <Download className="size-4" /> Télécharger
                        </a>
                    )}
                    <button type="button" aria-pressed={preview} onClick={() => setPreview(!preview)} className="dgf-btn inline-flex h-10 items-center gap-2 border border-[#DFE2E7] bg-white px-4 text-sm font-semibold dark:bg-white/5">
                        <Eye className="size-4" /> {preview ? 'Masquer l’aperçu' : 'Aperçu'}
                    </button>
                </div>
                <p className="text-dgf-muted mt-3 text-xs">Le rapport reprend les chiffres en vigueur au moment où vous le produisez : situation au {today}, limitée à votre périmètre.</p>
            </Section>
            <Section title="Ce que contient le rapport" aside={formats[key]}>
                <div className="-mx-6 -my-5 overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="text-dgf-muted text-left text-xs">
                            <tr className="border-b border-[#EFEEEA] dark:border-white/10">
                                <th className="px-6 py-2.5 font-semibold">Partie</th>
                                <th className="px-3 py-2.5 font-semibold">Ce qu’on y lit</th>
                                <th className="px-3 py-2.5 font-semibold">Source</th>
                                <th className="px-6 py-2.5 text-right font-semibold">Données au</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFEEEA] dark:divide-white/10">
                            {PARTS(key, today).map((p, i) => (
                                <tr key={p.part}>
                                    <td className="text-dgf-ink px-6 py-2.5 font-semibold">
                                        {i + 1}. {p.part}
                                    </td>
                                    <td className="text-dgf-muted px-3 py-2.5">{p.reads}</td>
                                    <td className="px-3 py-2.5">{p.source}</td>
                                    <td className="dgf-num px-6 py-2.5 text-right">{p.at}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {preview && <iframe title={`Aperçu : ${formats[key]}`} src={`/reporting/${key}?type=apercu`} className="mt-9 h-[560px] w-full rounded-[5px] border border-[#DFE2E7] bg-white" />}
            </Section>
        </div>
    );
}

/** « Rapports déjà produits »: the reports the user produced, to produce again with today's figures. */
function History({ history }: { history: Props['history'] }) {
    return (
        <Section title="Rapports déjà produits" aside="les plus récents d’abord">
            {history.length === 0 ? (
                <Empty>Aucun rapport produit.</Empty>
            ) : (
                <div className="-mx-6 -my-5 overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="text-dgf-muted text-left text-xs">
                            <tr className="border-b border-[#EFEEEA] dark:border-white/10">
                                <th className="px-6 py-2.5 font-semibold">Rapport</th>
                                <th className="px-3 py-2.5 font-semibold">Produit le</th>
                                <th className="px-3 py-2.5 font-semibold">Par</th>
                                <th className="px-3 py-2.5 font-semibold">Format</th>
                                <th className="px-6 py-2.5 text-right font-semibold">Fichier</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFEEEA] dark:divide-white/10">
                            {history.map((h) => (
                                <tr key={h.id}>
                                    <td className="text-dgf-ink px-6 py-2.5 font-semibold">{h.format}</td>
                                    <td className="dgf-num px-3 py-2.5">
                                        {date(h.at)} à {new Date(h.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                                    </td>
                                    <td className="px-3 py-2.5">Vous</td>
                                    <td className="px-3 py-2.5">{TYPE[h.type] ?? h.type}</td>
                                    <td className="px-6 py-2.5 text-right">
                                        {h.key && (
                                            <a href={`/reporting/${h.key}?type=${h.type === 'csv' ? 'csv' : 'pdf'}&telecharger=1`} className="dgf-link inline-flex items-center gap-1 text-xs font-semibold">
                                                <Download className="size-3.5" /> Télécharger
                                            </a>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <p className="text-dgf-muted mt-4 text-xs">Un rapport produit reprend les chiffres de sa date. Pour une situation à jour, produisez-en un nouveau.</p>
        </Section>
    );
}

export default function Reporting({ period, entry, formats, history, declarations }: Props) {

    return (
        <AppLayout breadcrumbs={[{ title: 'Reporting et exports', href: '/reporting' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={FileBarChart} title="Rapports" meta="Une saisie unique, des rapports tirés des mêmes données, limités à votre périmètre" />

                {entry.map((p) => (
                    <MonthlyReport key={p.id} project={p} period={period} />
                ))}

                {Object.keys(formats).length > 0 && <ReportBuilder formats={formats} />}

                {declarations && <Declarations {...declarations} />}

                {Object.keys(formats).length > 0 && <History history={history} />}
            </div>
        </AppLayout>
    );
}

const monthLabel = (period: string) => {
    const [y, m] = period.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
};

/** DSEPPP follow-up of the UGP monthly reports for the month just closed: missing ones first. */
function Declarations({ period, rows }: NonNullable<Props['declarations']>) {
    const received = rows.filter((r) => r.receivedAt).length;
    const sorted = [...rows].sort((a, b) => Number(!!a.receivedAt) - Number(!!b.receivedAt) || a.code.localeCompare(b.code));
    return (
        <Section title={`Déclarations mensuelles des UGP · ${monthLabel(period)}`} aside={`${received} reçue(s) sur ${rows.length} projet(s) en vigueur ou en exécution`}>
            {rows.length === 0 ? (
                <Empty>Aucun projet en vigueur ou en exécution sur votre périmètre.</Empty>
            ) : (
                <ul className="divide-dgf-rule -my-1 divide-y text-sm">
                    {sorted.map((r) => (
                        <li key={r.id} className="grid gap-1 py-2 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                            <Link href={`/projets/${r.id}`} className="min-w-0 font-semibold hover:text-dgf-orange-ink">
                                <span className="font-mono text-xs text-dgf-muted">{r.code}</span> {r.title}
                            </Link>
                            {r.receivedAt ? (
                                <span className="text-xs font-semibold text-dgf-green-ink">Reçue le {date(r.receivedAt)}</span>
                            ) : (
                                <span className="text-xs font-semibold text-dgf-orange-ink">
                                    Non reçue{r.lastPeriod ? ` · dernière : ${monthLabel(r.lastPeriod)}` : ' · aucune déclaration'}
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </Section>
    );
}

/** UGP monthly report: PTBA progress, difficulties, an attachment and a blocker on a pending ANO or an exemption file. */
function MonthlyReport({ project, period }: { project: EntryProject; period: string }) {
    const activities = project.ptba?.activities ?? [];
    const [saved, setSaved] = useState<string | null>(null);
    const form = useForm<{
        project_id: number;
        period: string;
        activities: { id: number; physical_rate: string; actual_amount: string }[];
        difficulties: string;
        blocker_kind: string;
        blocker_target: string;
        blocker_description: string;
        file: File | null;
    }>({
        project_id: project.id,
        period,
        activities: activities.map((a) => ({
            id: a.id,
            physical_rate: a.physical_rate === null ? '' : String(Number(a.physical_rate)),
            actual_amount: String(Number(a.actual_amount ?? 0)),
        })),
        difficulties: '',
        blocker_kind: '',
        blocker_target: '',
        blocker_description: '',
        file: null,
    });
    const set = (i: number, key: 'physical_rate' | 'actual_amount', value: string) =>
        form.setData('activities', form.data.activities.map((row, j) => (j === i ? { ...row, [key]: value } : row)));
    const targets: { id: number; label: string; elapsed?: number; target?: number }[] =
        form.data.blocker_kind === 'ano' ? project.anos : form.data.blocker_kind === 'exoneration' ? project.exemptions : [];

    return (
        <Section
            title={`Rapport mensuel · ${project.code}`}
            aside={project.last ? `dernier envoi : ${project.last.period}${project.last.submitted_at ? ` (${date(project.last.submitted_at)})` : ''}` : 'aucun envoi'}
        >
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/reporting/mensuel', {
                        forceFormData: true,
                        preserveScroll: true,
                        onSuccess: () => {
                            setSaved(new Date().toLocaleTimeString('fr-FR'));
                            form.reset('difficulties', 'blocker_kind', 'blocker_target', 'blocker_description', 'file');
                        },
                    });
                }}
                className="grid gap-5"
            >
                <div className="grid gap-3 md:grid-cols-[12rem_minmax(0,1fr)]">
                    <Field label="Mois" error={form.errors.period}>
                        {(id) => <TextInput id={id} type="month" value={form.data.period} onChange={(e) => form.setData('period', e.target.value)} />}
                    </Field>
                    <p className="text-dgf-muted self-end text-sm">{project.title}</p>
                </div>

                {!project.ptba ? (
                    <Empty>Aucun PTBA saisi pour ce projet.</Empty>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-dgf-line text-dgf-muted border-b text-left text-[0.68rem] uppercase">
                                <th className="py-1.5 pr-3 font-semibold">Activité du PTBA {project.ptba.year}</th>
                                <th className="py-1.5 pr-3 font-semibold">Échéance</th>
                                <th className="py-1.5 pr-3 text-right font-semibold">Prévu</th>
                                <th className="w-40 py-1.5 pr-3 font-semibold">Réalisé (FCFA)</th>
                                <th className="w-32 py-1.5 font-semibold">Physique (%)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-dgf-rule divide-y">
                            {activities.map((a, i) => (
                                <tr key={a.id}>
                                    <td className="py-1.5 pr-3">
                                        {a.title}
                                        <span className="text-dgf-muted block text-xs">{a.responsible ?? 'Responsable non renseigné'}</span>
                                    </td>
                                    <td className="py-1.5 pr-3 whitespace-nowrap">{date(a.due_on)}</td>
                                    <td className="dgf-num py-1.5 pr-3 text-right">{moneyShort(a.forecast_amount)}</td>
                                    <td className="py-1.5 pr-3">
                                        <TextInput type="number" min={0} aria-label={`Réalisé, ${a.title}`} value={form.data.activities[i].actual_amount} onChange={(e) => set(i, 'actual_amount', e.target.value)} />
                                    </td>
                                    <td className="py-1.5">
                                        <TextInput
                                            type="number"
                                            min={0}
                                            max={100}
                                            step="0.5"
                                            aria-label={`Avancement physique, ${a.title}`}
                                            value={form.data.activities[i].physical_rate}
                                            onChange={(e) => set(i, 'physical_rate', e.target.value)}
                                        />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}

                <Field label="Difficultés rencontrées" error={form.errors.difficulties}>
                    {(id) => (
                        <textarea
                            id={id}
                            rows={3}
                            value={form.data.difficulties}
                            onChange={(e) => form.setData('difficulties', e.target.value)}
                            className="border-dgf-line w-full rounded-2xl border bg-white px-3 py-2 text-sm dark:bg-white/5"
                        />
                    )}
                </Field>

                <fieldset className="border-dgf-rule grid gap-3 rounded-[5px] border p-4 md:grid-cols-[14rem_minmax(0,1fr)]">
                    <legend className="text-dgf-ink px-1 text-sm font-semibold">Signaler un blocage</legend>
                    <Field label="Nature">
                        {(id) => (
                            <SelectInput id={id} value={form.data.blocker_kind} onChange={(e) => form.setData({ ...form.data, blocker_kind: e.target.value, blocker_target: '' })}>
                                <option value="">Aucun blocage</option>
                                <option value="ano" disabled={!project.anos.length}>
                                    ANO en attente
                                </option>
                                <option value="exoneration" disabled={!project.exemptions.length}>
                                    Dossier d’exonération
                                </option>
                            </SelectInput>
                        )}
                    </Field>
                    <Field label={form.data.blocker_kind === 'exoneration' ? 'Dossier concerné' : 'ANO concerné'} error={form.errors.blocker_target}>
                        {(id) => (
                            <SelectInput id={id} disabled={!form.data.blocker_kind} value={form.data.blocker_target} onChange={(e) => form.setData('blocker_target', e.target.value)}>
                                <option value="">Choisir…</option>
                                {targets.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.label}
                                        {t.elapsed !== undefined ? ` · ${t.elapsed} j / ${t.target} j` : ''}
                                    </option>
                                ))}
                            </SelectInput>
                        )}
                    </Field>
                    <Field label="Description du blocage" error={form.errors.blocker_description} className="md:col-span-2">
                        {(id) => (
                            <TextInput
                                id={id}
                                disabled={!form.data.blocker_kind}
                                value={form.data.blocker_description}
                                onChange={(e) => form.setData('blocker_description', e.target.value)}
                                placeholder="Ce qui bloque, depuis quand, ce qui est attendu"
                            />
                        )}
                    </Field>
                </fieldset>

                <Field label="Pièce justificative (facultative)" error={form.errors.file}>
                    {(id) => <input id={id} type="file" onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)} className="text-sm" />}
                </Field>

                <div className="flex items-center gap-3">
                    <Btn type="submit" busy={form.processing}>
                        Envoyer le rapport du mois
                    </Btn>
                    {saved && (
                        <span className="text-dgf-green-ink text-sm" role="status">
                            Envoyé à {saved} : la fiche projet est à jour pour tous les acteurs.
                        </span>
                    )}
                </div>
            </form>
        </Section>
    );
}
