import { Btn, Field, SelectInput, TextInput } from '@/components/dgf/form';
import { Empty, PageHead, Section } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, moneyShort } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router, useForm } from '@inertiajs/react';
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
    recipients: { id: number; name: string; organization: string; role: string; institution: string }[];
    institutions: Record<string, string>;
    withoutAccount: string[];
    sent: { name: string | null; organization: string; kind: 'principal' | 'copie' }[];
};
type Dossier = {
    id: number;
    type: string;
    title: string;
    period: string | null;
    body: string | null;
    status: string;
    comment: string | null;
    submitted_at: string | null;
    project: { id: number; code: string } | null;
    author: { id: number; name: string } | null;
};
type Recipient = { user_id?: number; institution?: string; kind: 'principal' | 'copie' };
type Props = {
    period: string;
    entry: EntryProject[];
    formats: Record<string, string>;
    history: { id: number; at: string; key: string | null; format: string; type: string }[];
    declarations: { period: string; rows: { id: number; code: string; title: string; receivedAt: string | null; lastPeriod: string | null }[] } | null;
    dossiers: Dossier[];
    canDeclare: boolean;
    canReview: boolean;
    declarationTypes: Record<string, string>;
    declareProjects: { id: number; code: string; title: string }[];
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
                <div className="-mx-4 -my-3 overflow-x-auto">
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
                <div className="-mx-4 -my-3 overflow-x-auto">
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

export default function Reporting({ period, entry, formats, history, declarations, dossiers, canDeclare, canReview, declarationTypes, declareProjects }: Props) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Reporting et exports', href: '/reporting' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
                <PageHead
                    icon={FileBarChart}
                    title="Rapports"
                    meta="Une saisie unique, des rapports tirés des mêmes données, limités à votre périmètre"
                    actions={
                        <Link href="/reporting/evaluation" className="dgf-btn inline-flex h-10 items-center bg-[#E98735] px-4 text-sm font-bold text-[#273142]">
                            Évaluation des cadres
                        </Link>
                    }
                />

                {entry.map((p) => (
                    <MonthlyReport key={p.id} project={p} period={period} />
                ))}

                {(canDeclare || dossiers.length > 0) && (
                    <DeclarationDesk dossiers={dossiers} canDeclare={canDeclare} canReview={canReview} types={declarationTypes} projects={declareProjects} period={period} />
                )}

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
        recipients: Recipient[];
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
        recipients: project.recipients[0] ? [{ user_id: project.recipients[0].id, kind: 'principal' }] : [],
    });
    const people = project.recipients;
    const chosen = form.data.recipients;
    const toggle = (id: number) => {
        const has = chosen.some((r) => r.user_id === id);
        const next: Recipient[] = has ? chosen.filter((r) => r.user_id !== id) : [...chosen, { user_id: id, kind: 'copie' }];
        // the principal recipient is a person with an account, who actually receives the report
        const first = next.findIndex((r) => r.user_id);
        if (first >= 0 && !next.some((r) => r.kind === 'principal')) {
            next[first] = { ...next[first], kind: 'principal' };
        }
        form.setData('recipients', next);
    };
    const toggleInstitution = (code: string) =>
        form.setData(
            'recipients',
            chosen.some((r) => r.institution === code) ? chosen.filter((r) => r.institution !== code) : [...chosen, { institution: code, kind: 'copie' }],
        );
    const principal = (id: number) =>
        form.setData(
            'recipients',
            chosen.map((r) => ({ ...r, kind: r.user_id === id ? ('principal' as const) : ('copie' as const) })),
        );
    const set = (i: number, key: 'physical_rate' | 'actual_amount', value: string) =>
        form.setData('activities', form.data.activities.map((row, j) => (j === i ? { ...row, [key]: value } : row)));
    const targets: { id: number; label: string; elapsed?: number; target?: number }[] =
        form.data.blocker_kind === 'ano' ? project.anos : form.data.blocker_kind === 'exoneration' ? project.exemptions : [];

    return (
        <Section
            id="saisie"
            title={`Rapport mensuel · ${project.code}`}
            aside={project.last ? `dernier envoi : ${project.last.period}${project.last.submitted_at ? ` (${date(project.last.submitted_at)})` : ''}` : 'aucun envoi'}
        >
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.transform((data) => ({
                        ...data,
                        activities: data.activities.map((row) => ({
                            ...row,
                            physical_rate: row.physical_rate === '' ? null : row.physical_rate,
                            actual_amount: row.actual_amount === '' ? null : row.actual_amount,
                        })),
                    }));
                    form.post('/reporting/mensuel', {
                        forceFormData: form.data.file !== null,
                        preserveScroll: true,
                        onSuccess: () => {
                            setSaved(new Date().toLocaleTimeString('fr-FR'));
                            form.reset('difficulties', 'blocker_kind', 'blocker_target', 'blocker_description', 'file');
                        },
                    });
                }}
                className="grid gap-3"
            >
                {Object.keys(form.errors).length > 0 && (
                    <p className="text-dgf-danger text-sm font-semibold" role="alert">
                        Le rapport n’a pas été envoyé. {Object.values(form.errors)[0]}
                    </p>
                )}
                <div className="grid gap-3 md:grid-cols-[12rem_minmax(0,1fr)]">
                    <Field label="Mois" error={form.errors.period}>
                        {(id) => <TextInput id={id} type="month" value={form.data.period} onChange={(e) => form.setData('period', e.target.value)} />}
                    </Field>
                    <p className="text-dgf-muted self-end text-sm">{project.title}</p>
                </div>

                {!project.ptba ? (
                    <Empty>Aucun PTBA saisi pour ce projet.</Empty>
                ) : (
                    <div className="overflow-x-auto">
                    <table className="w-full min-w-[40rem] text-sm">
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
                                        <TextInput type="number" min={0} step="any" aria-label={`Réalisé, ${a.title}`} value={form.data.activities[i].actual_amount} onChange={(e) => set(i, 'actual_amount', e.target.value)} />
                                    </td>
                                    <td className="py-1.5">
                                        <TextInput
                                            type="number"
                                            min={0}
                                            max={100}
                                            step="any"
                                            aria-label={`Avancement physique, ${a.title}`}
                                            value={form.data.activities[i].physical_rate}
                                            onChange={(e) => set(i, 'physical_rate', e.target.value)}
                                        />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    </div>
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

                <fieldset className="border-dgf-rule grid gap-2 rounded-[5px] border p-4">
                    <legend className="text-dgf-ink px-1 text-sm font-semibold">Destinataires du rapport</legend>
                    <p className="text-dgf-muted text-xs">
                        Une seule saisie pour tous les destinataires : un destinataire principal et, si besoin, des copies. Pour les institutions qui ont un compte, seuls les comptes liés à ce projet apparaissent.
                    </p>
                    <ul className="grid gap-2">
                        {Object.entries(project.institutions).map(([code, name]) => {
                            const offline = project.withoutAccount.includes(code);
                            const accounts = people.filter((person) => person.institution === code);
                            return (
                                <li key={code} className="rounded-[5px] bg-[#F7F8F7] px-3 py-2 text-sm dark:bg-white/5">
                                    {offline ? (
                                        <label className="flex items-start gap-2">
                                            <input type="checkbox" checked={chosen.some((r) => r.institution === code)} onChange={() => toggleInstitution(code)} className="mt-1 accent-[#27865B]" />
                                            <span>
                                                <b className="text-dgf-ink">{name}</b>
                                                <small className="text-dgf-muted block">Sans compte dans la plateforme : inscrit en copie sur le rapport, rien ne lui est envoyé ici.</small>
                                            </span>
                                        </label>
                                    ) : (
                                        <>
                                            <b className="text-dgf-ink">{name}</b>
                                            {accounts.length === 0 ? (
                                                <small className="text-dgf-muted block">Aucun compte lié à ce projet.</small>
                                            ) : (
                                                <ul className="mt-1 grid gap-1">
                                                    {accounts.map((person) => {
                                                        const row = chosen.find((r) => r.user_id === person.id);
                                                        return (
                                                            <li key={person.id} className="flex flex-wrap items-center justify-between gap-2">
                                                                <label className="flex min-w-0 items-center gap-2">
                                                                    <input type="checkbox" checked={!!row} onChange={() => toggle(person.id)} className="accent-[#27865B]" />
                                                                    <span>
                                                                        {person.name}
                                                                        <small className="text-dgf-muted block">
                                                                            {person.organization} · {person.role}
                                                                        </small>
                                                                    </span>
                                                                </label>
                                                                {row && (
                                                                    <label className="flex items-center gap-2 text-xs font-semibold">
                                                                        <input type="radio" name={`principal-${project.id}`} checked={row.kind === 'principal'} onChange={() => principal(person.id)} className="accent-[#E98735]" />
                                                                        {row.kind === 'principal' ? 'Destinataire principal' : 'En copie'}
                                                                    </label>
                                                                )}
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            )}
                                        </>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                    {chosen.length > 0 && (
                        <p className="text-dgf-ink text-xs">
                            Envoi prévu : {chosen.map((r) => `${r.user_id ? (people.find((p) => p.id === r.user_id)?.name ?? '') : project.institutions[r.institution ?? '']} (${r.kind === 'principal' ? 'principal' : 'copie'})`).join(' · ')}
                        </p>
                    )}
                    {project.sent.length > 0 && (
                        <p className="text-dgf-muted text-xs">
                            Dernier envoi : {project.sent.map((r) => `${r.name ? `${r.name} · ` : ''}${r.organization} · ${r.kind === 'principal' ? 'principal' : 'copie'}`).join(' ; ')}
                        </p>
                    )}
                </fieldset>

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

const DOSSIER_STATUS: Record<string, string> = {
    brouillon: 'Brouillon',
    soumise: 'Soumise',
    en_verification: 'En vérification',
    complement: 'Complément demandé',
    a_corriger: 'À corriger',
    validee: 'Validée',
    rejetee: 'Rejetée',
};

function DeclarationDesk({
    dossiers,
    canDeclare,
    canReview,
    types,
    projects,
    period,
}: {
    dossiers: Dossier[];
    canDeclare: boolean;
    canReview: boolean;
    types: Record<string, string>;
    projects: { id: number; code: string; title: string }[];
    period: string;
}) {
    const form = useForm<{ project_id: string; type: string; title: string; period: string; body: string; status: string; file: File | null }>({
        project_id: projects[0] ? String(projects[0].id) : '',
        type: Object.keys(types)[0] ?? 'avancement',
        title: '',
        period,
        body: '',
        status: 'brouillon',
        file: null,
    });
    const send = (status: 'brouillon' | 'soumise') => {
        form.transform((data) => ({ ...data, status }));
        form.post('/reporting/declarations', { forceFormData: true, preserveScroll: true });
    };
    return (
        <Section title="Déclarations" aside="brouillon, soumission, puis vérification">
            {canDeclare && (
                <form className="mb-4 grid gap-3 md:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
                    <Field label="Projet" error={form.errors.project_id}>
                        {(id) => (
                            <SelectInput id={id} value={form.data.project_id} onChange={(e) => form.setData('project_id', e.target.value)}>
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.code} · {p.title}
                                    </option>
                                ))}
                            </SelectInput>
                        )}
                    </Field>
                    <Field label="Type" error={form.errors.type}>
                        {(id) => (
                            <SelectInput id={id} value={form.data.type} onChange={(e) => form.setData('type', e.target.value)}>
                                {Object.entries(types).map(([k, label]) => (
                                    <option key={k} value={k}>
                                        {label}
                                    </option>
                                ))}
                            </SelectInput>
                        )}
                    </Field>
                    <Field label="Objet" error={form.errors.title} className="md:col-span-2">
                        {(id) => <TextInput id={id} value={form.data.title} onChange={(e) => form.setData('title', e.target.value)} />}
                    </Field>
                    <Field label="Période" error={form.errors.period}>
                        {(id) => <TextInput id={id} type="month" value={form.data.period} onChange={(e) => form.setData('period', e.target.value)} />}
                    </Field>
                    <Field label="Pièce" error={form.errors.file}>
                        {(id) => <input id={id} type="file" className="text-sm" onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)} />}
                    </Field>
                    <Field label="Contenu" error={form.errors.body} className="md:col-span-2">
                        {(id) => (
                            <textarea
                                id={id}
                                rows={3}
                                value={form.data.body}
                                onChange={(e) => form.setData('body', e.target.value)}
                                className="border-dgf-line w-full rounded-[5px] border bg-white px-3 py-2 text-sm dark:bg-white/5"
                            />
                        )}
                    </Field>
                    <div className="flex flex-wrap gap-2 md:col-span-2">
                        <Btn type="button" variant="ghost" busy={form.processing} onClick={() => send('brouillon')}>
                            Enregistrer le brouillon
                        </Btn>
                        <Btn type="button" busy={form.processing} onClick={() => send('soumise')}>
                            Soumettre
                        </Btn>
                    </div>
                </form>
            )}
            {dossiers.length === 0 ? (
                <Empty>Aucune déclaration.</Empty>
            ) : (
                <ul className="divide-dgf-rule divide-y text-sm">
                    {dossiers.map((d) => (
                        <li key={d.id} className="grid gap-2 py-3">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <p className="font-semibold">
                                    <span className="text-dgf-muted font-mono text-xs">{d.project?.code}</span> {d.title}
                                    <span className="text-dgf-muted block text-xs font-normal">
                                        {types[d.type] ?? d.type} · {d.author?.name ?? '—'}
                                        {d.period ? ` · ${d.period}` : ''}
                                        {d.submitted_at ? ` · soumise le ${date(d.submitted_at)}` : ''}
                                    </span>
                                </p>
                                <span className="text-dgf-orange-ink text-xs font-bold">{DOSSIER_STATUS[d.status] ?? d.status}</span>
                            </div>
                            {d.body && <p className="text-dgf-ink">{d.body}</p>}
                            {d.comment && <p className="text-dgf-muted text-xs">Observation : {d.comment}</p>}
                            {((canReview && ['soumise', 'en_verification'].includes(d.status)) || (canDeclare && ['a_corriger', 'complement'].includes(d.status))) && (
                                <DeclarationMove id={d.id} review={canReview && ['soumise', 'en_verification'].includes(d.status)} />
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </Section>
    );
}

function DeclarationMove({ id, review }: { id: number; review: boolean }) {
    const form = useForm<{ status: string; comment: string; file: File | null }>({ status: review ? 'en_verification' : 'soumise', comment: '', file: null });
    const options = review
        ? [
              ['en_verification', 'Mettre en vérification'],
              ['complement', 'Demander un complément'],
              ['a_corriger', 'Demander une correction'],
              ['validee', 'Valider'],
              ['rejetee', 'Rejeter'],
          ]
        : [['soumise', 'Soumettre à nouveau']];
    return (
        <form
            className="grid gap-2 md:grid-cols-[14rem_minmax(0,1fr)_auto]"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(`/reporting/declarations/${id}`, { forceFormData: true, preserveScroll: true });
            }}
        >
            <SelectInput aria-label="Suite donnée" value={form.data.status} onChange={(e) => form.setData('status', e.target.value)}>
                {options.map(([value, label]) => (
                    <option key={value} value={value}>
                        {label}
                    </option>
                ))}
            </SelectInput>
            <TextInput aria-label="Observation" placeholder="Observation" value={form.data.comment} onChange={(e) => form.setData('comment', e.target.value)} />
            <div className="flex items-center gap-2">
                <input aria-label="Pièce de la décision" type="file" required className="text-xs" onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)} />
                <Btn type="submit" busy={form.processing}>
                    Enregistrer
                </Btn>
            </div>
            {form.errors.file && <p className="text-dgf-danger text-xs md:col-span-3">{form.errors.file}</p>}
        </form>
    );
}
