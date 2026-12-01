import { Btn, Field, SelectInput, TextInput } from '@/components/dgf/form';
import { Counter, ModulePage } from '@/components/dgf/module-page';
import { Empty } from '@/components/dgf/registre';
import { money, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';

type Month = { month: number; need: number; budgeted: number; mobilized: number };
type Row = {
    id: number;
    code: string;
    title: string;
    ministry: string | null;
    need: number;
    budgeted: number;
    mobilized: number;
    gap: number;
    gapPct: number | null;
    registrationRate: number | null;
    mobilizationRate: number | null;
    months: Month[];
};
type Props = {
    year: number;
    rows: Row[];
    totals: { need: number; budgeted: number; mobilized: number; registrationRate: number | null; mobilizationRate: number | null; inGap: number };
    projects: { id: number; code: string; title: string }[];
    canUpdate: boolean;
    canRemind: boolean;
};

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const rate = (v: number | null, what: string) => (v === null ? `Non calculable : ${what} non renseigné` : pct(v));

/** Exécuter: State counterpart, need / budgeted / mobilized with the two rates (02 § 2.3, alerts A05, A17). */
export default function Contrepartie({ year, rows, totals, projects, canUpdate, canRemind }: Props) {
    const [ministry, setMinistry] = useState('');
    // « Saisir » on a row pre-selects its project in the entry form
    const [preset, setPreset] = useState<number | null>(null);
    const [reminded, setReminded] = useState<Record<number, boolean>>({});
    const remind = (r: Row) =>
        router.post(
            `/exonerations/contrepartie/${r.id}/relance`,
            { year },
            { preserveScroll: true, onSuccess: () => setReminded({ ...reminded, [r.id]: true }) },
        );
    const [open, setOpen] = useState<number | null>(rows[0]?.id ?? null);
    const ministries = [...new Set(rows.map((r) => r.ministry).filter(Boolean))] as string[];
    const shown = rows.filter((r) => !ministry || r.ministry === ministry);

    return (
        <ModulePage
            module="exonerations"
            title="Exonérations et contrepartie de l’État"
            tab="Contrepartie de l’État"
            meta={`Besoin issu du PTBA, montant inscrit au budget et montant mobilisé, ${year}`}
            actions={
                <label className="text-dgf-ink inline-flex h-10 items-center gap-2 rounded-full bg-white/85 pr-1.5 pl-4 text-sm font-semibold shadow-sm">
                    Année
                    <SelectInput
                        value={year}
                        onChange={(e) => router.get('/exonerations/contrepartie', { annee: e.target.value })}
                        className="h-8 w-24 rounded-full border-0 text-xs"
                    >
                        {[year - 1, year, year + 1].map((y) => (
                            <option key={y}>{y}</option>
                        ))}
                    </SelectInput>
                </label>
            }
        >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <Counter label="Besoin de l’année" value={`${moneyShort(totals.need)} FCFA`} />
                <Counter
                    label="Inscrit au budget"
                    value={`${moneyShort(totals.budgeted)} FCFA`}
                    note={`taux d’inscription ${rate(totals.registrationRate, 'besoin')}`}
                />
                <Counter
                    label="Mobilisé"
                    value={`${moneyShort(totals.mobilized)} FCFA`}
                    note={`taux de mobilisation ${rate(totals.mobilizationRate, 'inscrit')}`}
                />
                <Counter
                    label="Taux d’inscription"
                    value={totals.registrationRate === null ? 'Non calculable' : pct(totals.registrationRate)}
                    tone="orange"
                />
                <Counter label="Projets en écart" value={totals.inGap} tone={totals.inGap ? 'danger' : 'green'} />
            </div>

            {canUpdate && <Entry key={preset ?? 'entry'} projects={projects} year={year} preset={preset} />}

            <section className="dgf-panel">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1EFEA] px-5 py-3.5 dark:border-white/10">
                    <h2 className="dgf-eyebrow text-dgf-ink">Par projet, écart décroissant</h2>
                    <SelectInput
                        aria-label="Filtrer par ministère"
                        value={ministry}
                        onChange={(e) => setMinistry(e.target.value)}
                        className="h-9 w-64 text-xs"
                    >
                        <option value="">Tous les ministères</option>
                        {ministries.map((m) => (
                            <option key={m}>{m}</option>
                        ))}
                    </SelectInput>
                </header>
                {shown.length === 0 ? (
                    <div className="p-5">
                        <Empty>Aucune contrepartie saisie pour {year}.</Empty>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[860px] text-sm">
                            <thead>
                                <tr className="border-dgf-line text-dgf-muted border-b text-left text-[0.68rem] uppercase">
                                    <th className="px-5 py-2">Projet</th>
                                    <th className="px-3 py-2 text-right">Besoin</th>
                                    <th className="px-3 py-2 text-right">Inscrit</th>
                                    <th className="px-3 py-2 text-right">Mobilisé</th>
                                    <th className="px-3 py-2 text-right">Écart</th>
                                    <th className="px-3 py-2 text-right">Inscription</th>
                                    <th className="px-3 py-2 text-right">Mobilisation</th>
                                    {(canUpdate || canRemind) && <th className="px-5 py-2 text-right">Actions</th>}
                                </tr>
                            </thead>
                            <tbody className="divide-dgf-rule divide-y">
                                {shown.map((r) => (
                                    <tr
                                        key={r.id}
                                        className={cn('hover:bg-dgf-orange-wash cursor-pointer', open === r.id && 'bg-dgf-orange-wash')}
                                        onClick={() => setOpen(r.id)}
                                    >
                                        <td className="px-5 py-2.5">
                                            <Link
                                                href={`/projets/${r.id}`}
                                                className="font-mono text-xs font-semibold"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                {r.code}
                                            </Link>
                                            <span className="text-dgf-muted block text-xs">{r.ministry ?? 'Ministère non renseigné'}</span>
                                        </td>
                                        <td className="dgf-num px-3 py-2.5 text-right">{money(r.need)}</td>
                                        <td className="dgf-num px-3 py-2.5 text-right">{money(r.budgeted)}</td>
                                        <td className="dgf-num px-3 py-2.5 text-right">{money(r.mobilized)}</td>
                                        <td className={cn('dgf-num px-3 py-2.5 text-right font-semibold', r.gap > 0 && 'text-dgf-danger')}>
                                            {r.gap > 0 ? `${money(r.gap)} (${pct(r.gapPct)})` : 'Aucun écart'}
                                        </td>
                                        <td className="dgf-num px-3 py-2.5 text-right">{rate(r.registrationRate, 'besoin')}</td>
                                        <td className="dgf-num px-3 py-2.5 text-right">{rate(r.mobilizationRate, 'inscrit')}</td>
                                        {(canUpdate || canRemind) && (
                                            <td className="px-5 py-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                <span className="inline-flex gap-1.5">
                                                    {canUpdate && (
                                                        <Btn
                                                            variant="secondary"
                                                            className="h-7 px-2.5 text-xs"
                                                            onClick={() => {
                                                                setPreset(r.id);
                                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                                            }}
                                                        >
                                                            Saisir
                                                        </Btn>
                                                    )}
                                                    {canRemind &&
                                                        r.gap > 0 &&
                                                        (reminded[r.id] ? (
                                                            <span className="text-dgf-green-ink text-xs font-semibold" role="status">
                                                                Relance envoyée
                                                            </span>
                                                        ) : (
                                                            <Btn
                                                                variant="danger"
                                                                className="h-7 px-2.5 text-xs"
                                                                onClick={() => remind(r)}
                                                                title="Prévenir le chargé de portefeuille, l’UGP et le ministère"
                                                            >
                                                                Relancer
                                                            </Btn>
                                                        ))}
                                                </span>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
            {open && shown.find((r) => r.id === open) && <MonthlyChart row={shown.find((r) => r.id === open)!} />}
        </ModulePage>
    );
}

function MonthlyChart({ row }: { row: Row }) {
    const max = Math.max(1, ...row.months.flatMap((m) => [m.need, m.budgeted, m.mobilized]));
    const series = [
        ['need', 'Besoin', 'bg-[#F6B47A]'],
        ['budgeted', 'Inscrit', 'bg-[#E98735]'],
        ['mobilized', 'Mobilisé', 'bg-[#27865B]'],
    ] as const;
    return (
        <section className="dgf-panel p-5">
            <h2 className="dgf-eyebrow text-dgf-ink">{row.code} · contrepartie mensuelle</h2>
            {row.months.length === 0 ? (
                <p className="text-dgf-muted mt-3 text-sm">Non renseigné : aucune saisie mensuelle.</p>
            ) : (
                <>
                    <div className="mt-4 flex h-44 items-end gap-2" role="img" aria-label={`Besoin, inscrit et mobilisé par mois pour ${row.code}`}>
                        {row.months.map((m) => (
                            <div key={m.month} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                                <div className="flex h-full items-end justify-center gap-0.5">
                                    {series.map(([k, label, color]) => (
                                        <span
                                            key={k}
                                            title={`${MONTHS[m.month - 1]} · ${label} ${money(m[k])}`}
                                            className={cn('w-1/4 rounded-t', color)}
                                            style={{ height: `${(m[k] / max) * 100}%` }}
                                        />
                                    ))}
                                </div>
                                <span className="text-dgf-muted mt-1 truncate text-center text-[0.65rem]">{MONTHS[m.month - 1]}</span>
                            </div>
                        ))}
                    </div>
                    <ul className="text-dgf-muted mt-2 flex gap-4 text-xs">
                        {series.map(([k, label, color]) => (
                            <li key={k} className="flex items-center gap-1.5">
                                <span className={cn('size-2.5 rounded-sm', color)} aria-hidden /> {label}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}

function Entry({ projects, year, preset }: { projects: Props['projects']; year: number; preset: number | null }) {
    const [saved, setSaved] = useState(false);
    const form = useForm({
        project_id: String(preset ?? projects[0]?.id ?? ''),
        year: String(year),
        month: String(new Date().getMonth() + 1),
        need_xof: '',
        budgeted_xof: '',
        mobilized_xof: '',
    });
    return (
        <form
            className="dgf-panel grid gap-3 p-5 md:grid-cols-[minmax(0,2fr)_8rem_repeat(3,minmax(0,1fr))_auto] md:items-end"
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/exonerations/contrepartie', {
                    preserveScroll: true,
                    onSuccess: () => {
                        form.reset('need_xof', 'budgeted_xof', 'mobilized_xof');
                        setSaved(true);
                    },
                });
            }}
        >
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
            <Field label="Mois" error={form.errors.month}>
                {(id) => (
                    <SelectInput id={id} value={form.data.month} onChange={(e) => form.setData('month', e.target.value)}>
                        {MONTHS.map((m, i) => (
                            <option key={m} value={i + 1}>
                                {m} {year}
                            </option>
                        ))}
                    </SelectInput>
                )}
            </Field>
            {(
                [
                    ['need_xof', 'Besoin (FCFA)'],
                    ['budgeted_xof', 'Inscrit (FCFA)'],
                    ['mobilized_xof', 'Mobilisé (FCFA)'],
                ] as const
            ).map(([k, label]) => (
                <Field key={k} label={label} error={form.errors[k]}>
                    {(id) => <TextInput id={id} inputMode="numeric" value={form.data[k]} onChange={(e) => form.setData(k, e.target.value)} />}
                </Field>
            ))}
            <Btn type="submit" busy={form.processing}>
                Enregistrer le mois
            </Btn>
            {saved && (
                <p className="text-dgf-green-ink text-xs md:col-span-6" role="status">
                    Mois enregistré : les taux et les alertes de contrepartie sont à jour.
                </p>
            )}
        </form>
    );
}
