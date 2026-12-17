import { Btn, Field, SelectInput, TextInput } from '@/components/dgf/form';
import { Empty, PageHead, Section } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import { ClipboardCheck } from 'lucide-react';
import { useState } from 'react';

type Line = { criterion: string; score: string | null; comment: string | null };
type Reco = { id: number; label: string; status: string; priority: string; due_on: string | null };
type Row = {
    id: number;
    period: string;
    cadre_name: string | null;
    ugp_label: string | null;
    observations: string | null;
    improvements: string | null;
    final_score: string | null;
    members: string[] | null;
    ugp_response: string | null;
    status: string;
    finalized_at: string | null;
    project: { id: number; code: string; title: string } | null;
    evaluator: { id: number; name: string } | null;
    lines: Line[];
    recommendations: Reco[];
};
type Props = {
    projects: { id: number; code: string; title: string; ugp: { label: string } | null; members: { name: string; role: string }[] }[];
    criteria: Record<string, string>;
    scale: Record<string, string>;
    canEvaluate: boolean;
    canRespond: boolean;
    rows: Row[];
};

export default function Evaluation({ projects, criteria, scale, canEvaluate, canRespond, rows }: Props) {
    const keys = Object.keys(criteria);
    const form = useForm({
        project_id: projects[0]?.id ?? '',
        period: new Date().toISOString().slice(0, 7),
        cadre_name: '',
        members: [] as string[],
        final_score: '',
        observations: '',
        improvements: '',
        finalize: false,
        lines: keys.map((criterion) => ({ criterion, score: '', comment: '' })),
        recommendations: [] as { label: string; criterion: string; responsible: string; due_on: string; priority: string }[],
        file: null as File | null,
    });
    const project = projects.find((p) => p.id === Number(form.data.project_id));
    const setLine = (i: number, key: 'score' | 'comment', value: string) =>
        form.setData('lines', form.data.lines.map((line, j) => (j === i ? { ...line, [key]: value } : line)));
    const save = (finalize: boolean) => {
        form.transform((data) => ({
            ...data,
            finalize,
            final_score: data.final_score || null,
            lines: data.lines.map((line) => ({ ...line, score: line.score || null, comment: line.comment || null })),
            recommendations: data.recommendations.filter((r) => r.label.trim()),
        }));
        form.post('/reporting/evaluation', { forceFormData: true, preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Reporting', href: '/reporting' }, { title: 'Évaluation des cadres', href: '/reporting/evaluation' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
                <PageHead icon={ClipboardCheck} title="Évaluation des cadres" meta="Chaque point peut être noté, ou laissé sans note. La pièce jointe est facultative." />

                {canEvaluate && (
                    <Section title="Nouvelle évaluation" aside={project?.ugp?.label ?? 'UGP du projet'}>
                        <form className="grid gap-3" onSubmit={(e) => e.preventDefault()}>
                            <div className="grid gap-3 md:grid-cols-3">
                                <Field label="Projet" error={form.errors.project_id}>
                                    {(id) => (
                                        <SelectInput id={id} value={String(form.data.project_id)} onChange={(e) => form.setData((data) => ({ ...data, project_id: Number(e.target.value), members: [] }))}>
                                            {projects.map((p) => (
                                                <option key={p.id} value={p.id}>{p.code} · {p.ugp?.label ?? 'UGP non renseignée'}</option>
                                            ))}
                                        </SelectInput>
                                    )}
                                </Field>
                                <Field label="Période" error={form.errors.period}>
                                    {(id) => <TextInput id={id} type="month" value={form.data.period} onChange={(e) => form.setData('period', e.target.value)} />}
                                </Field>
                                <Field label="Note finale" error={form.errors.final_score}>
                                    {(id) => (
                                        <SelectInput id={id} value={form.data.final_score} onChange={(e) => form.setData('final_score', e.target.value)}>
                                            <option value="">À saisir</option>
                                            {Object.entries(scale).map(([key, label]) => (
                                                <option key={key} value={key}>{label}</option>
                                            ))}
                                        </SelectInput>
                                    )}
                                </Field>
                            </div>
                            <fieldset>
                                <legend className="text-dgf-ink mb-2 text-sm font-semibold">Membres de l’UGP évalués{project?.ugp?.label ? ` · ${project.ugp.label}` : ''}</legend>
                                {(project?.members.length ?? 0) > 0 ? (
                                    <ul className="grid gap-2 sm:grid-cols-2">
                                        {project?.members.map((member) => (
                                            <li key={member.name}>
                                                <label className="flex items-center gap-2 rounded-[5px] bg-[#F7F6F2] px-3 py-2 text-sm dark:bg-white/5">
                                                    <input
                                                        type="checkbox"
                                                        checked={form.data.members.includes(member.name)}
                                                        onChange={(e) => form.setData('members', e.target.checked ? [...form.data.members, member.name] : form.data.members.filter((name) => name !== member.name))}
                                                    />
                                                    <span><b className="text-dgf-ink">{member.name}</b><small className="text-dgf-muted block">{member.role}</small></span>
                                                </label>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <Field label="Nom du membre" error={form.errors.cadre_name}>
                                        {(id) => <TextInput id={id} value={form.data.cadre_name} onChange={(e) => form.setData('cadre_name', e.target.value)} placeholder="Aucun membre enregistré pour cette UGP" />}
                                    </Field>
                                )}
                                {form.errors.members && <p className="text-dgf-red mt-1 text-xs">{form.errors.members}</p>}
                            </fieldset>
                            <fieldset className="grid gap-2">
                                <legend className="text-dgf-ink text-sm font-semibold">Notation des points <span className="text-dgf-muted font-medium">(facultatif)</span></legend>
                                <ul className="grid gap-2">
                                    {form.data.lines.map((line, i) => (
                                        <li key={line.criterion} className="grid gap-2 rounded-[5px] bg-[#F7F6F2] p-3 dark:bg-white/5">
                                            <p className="text-dgf-ink text-sm font-semibold">{criteria[line.criterion]}</p>
                                            <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Note, ${criteria[line.criterion]}`}>
                                                {Object.entries(scale).map(([key, label]) => (
                                                    <button
                                                        key={key}
                                                        type="button"
                                                        aria-pressed={line.score === key}
                                                        onClick={() => setLine(i, 'score', line.score === key ? '' : key)}
                                                        className={cn('h-9 rounded-[5px] px-3 text-xs font-bold', line.score === key ? 'bg-[#E98735] text-[#273142]' : 'text-dgf-ink bg-white ring-1 ring-[#DFE2E7] dark:bg-white/5')}
                                                    >
                                                        {label}
                                                    </button>
                                                ))}
                                            </div>
                                            <TextInput aria-label={`Commentaire, ${criteria[line.criterion]}`} value={line.comment} onChange={(e) => setLine(i, 'comment', e.target.value)} placeholder="Commentaire (facultatif)" />
                                        </li>
                                    ))}
                                </ul>
                            </fieldset>
                            {form.errors.lines && <p className="text-dgf-danger text-sm">{form.errors.lines}</p>}
                            <Field label="Observations" error={form.errors.observations}>
                                {(id) => <textarea id={id} rows={2} value={form.data.observations} onChange={(e) => form.setData('observations', e.target.value)} className="border-dgf-line w-full rounded-[5px] border bg-white px-3 py-2 text-sm dark:bg-white/5" />}
                            </Field>
                            <Field label="Points à améliorer" error={form.errors.improvements}>
                                {(id) => <textarea id={id} rows={2} value={form.data.improvements} onChange={(e) => form.setData('improvements', e.target.value)} className="border-dgf-line w-full rounded-[5px] border bg-white px-3 py-2 text-sm dark:bg-white/5" />}
                            </Field>
                            <div className="grid gap-2">
                                <div className="flex items-center justify-between">
                                    <p className="text-sm font-semibold">Recommandations</p>
                                    <Btn type="button" variant="ghost" onClick={() => form.setData('recommendations', [...form.data.recommendations, { label: '', criterion: '', responsible: project?.ugp?.label ?? '', due_on: '', priority: 'normale' }])}>Ajouter</Btn>
                                </div>
                                {form.data.recommendations.map((reco, i) => (
                                    <div key={i} className="grid gap-2 md:grid-cols-4">
                                        <TextInput aria-label="Intitulé" className="md:col-span-2" value={reco.label} placeholder="Intitulé" onChange={(e) => form.setData('recommendations', form.data.recommendations.map((r, j) => (j === i ? { ...r, label: e.target.value } : r)))} />
                                        <SelectInput aria-label="Critère lié" value={reco.criterion} onChange={(e) => form.setData('recommendations', form.data.recommendations.map((r, j) => (j === i ? { ...r, criterion: e.target.value } : r)))}>
                                            <option value="">Critère</option>
                                            {Object.entries(criteria).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                                        </SelectInput>
                                        <TextInput aria-label="Échéance" type="date" value={reco.due_on} onChange={(e) => form.setData('recommendations', form.data.recommendations.map((r, j) => (j === i ? { ...r, due_on: e.target.value } : r)))} />
                                    </div>
                                ))}
                            </div>
                            <Field label="Pièce jointe (facultative)" error={form.errors.file}>
                                {(id) => <input id={id} type="file" className="block w-full text-sm" onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)} />}
                            </Field>
                            <div className="flex flex-wrap gap-2">
                                <Btn type="button" variant="ghost" busy={form.processing} onClick={() => save(false)}>Enregistrer le brouillon</Btn>
                                <Btn type="button" busy={form.processing} onClick={() => save(true)}>Finaliser</Btn>
                            </div>
                        </form>
                    </Section>
                )}

                <Section title="Évaluations précédentes" aside={`${rows.length} évaluation(s)`}>
                    {rows.length === 0 ? <Empty>Aucune évaluation.</Empty> : (
                        <ul className="grid gap-3">
                            {rows.map((row) => <Past key={row.id} row={row} criteria={criteria} scale={scale} canRespond={canRespond} />)}
                        </ul>
                    )}
                </Section>
            </div>
        </AppLayout>
    );
}

function Past({ row, criteria, scale, canRespond }: { row: Row; criteria: Record<string, string>; scale: Record<string, string>; canRespond: boolean }) {
    const [open, setOpen] = useState(false);
    const reply = useForm({ ugp_response: row.ugp_response ?? '' });
    const scores = row.lines.map((l) => scale[l.score ?? '']).filter(Boolean);
    return (
        <li className="rounded-[5px] border border-[#EFEEEA] p-3 dark:border-white/10">
            <button type="button" className="flex w-full flex-wrap items-baseline justify-between gap-2 text-left" onClick={() => setOpen(!open)}>
                <span>
                    <b className="text-dgf-ink">{row.project?.code}</b> · {row.ugp_label ?? 'UGP'} · {row.period}
                    <small className="text-dgf-muted block">{row.evaluator?.name ?? '—'}{(row.members?.length ? row.members : row.cadre_name ? [row.cadre_name] : []).map((name) => ` · ${name}`).join('')}{row.final_score ? ` · note finale : ${scale[row.final_score] ?? row.final_score}` : ''}{row.finalized_at ? ` · finalisée le ${date(row.finalized_at)}` : ''}</small>
                </span>
                <span className="text-xs font-bold text-dgf-orange-ink">{row.status === 'finalisee' ? 'Finalisée' : 'Brouillon'}{scores[0] ? ` · ${scores.length} critère(s)` : ''}</span>
            </button>
            {open && (
                <div className="mt-3 grid gap-2 text-sm">
                    <ul className="grid gap-1">
                        {row.lines.map((line) => (
                            <li key={line.criterion} className="grid gap-1 md:grid-cols-[minmax(0,1fr)_10rem]">
                                <span>{criteria[line.criterion] ?? line.criterion}</span>
                                <span className="font-semibold">{line.score ? scale[line.score] ?? line.score : '—'}</span>
                                {line.comment && <span className="text-dgf-muted md:col-span-2">{line.comment}</span>}
                            </li>
                        ))}
                    </ul>
                    {row.observations && <p>Observations : {row.observations}</p>}
                    {row.improvements && <p>À améliorer : {row.improvements}</p>}
                    {row.recommendations.length > 0 && (
                        <ul className="text-xs">
                            {row.recommendations.map((r) => (
                                <li key={r.id}>
                                    <Link href="/recommandations" className="font-semibold hover:text-dgf-orange-ink">{r.label}</Link>
                                    {' '}· {r.status}{r.due_on ? ` · ${date(r.due_on)}` : ''}
                                </li>
                            ))}
                        </ul>
                    )}
                    {row.ugp_response && <p className="text-dgf-green-ink">Réponse de l’UGP : {row.ugp_response}</p>}
                    {canRespond && row.status === 'finalisee' && (
                        <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); reply.post(`/reporting/evaluation/${row.id}/reponse`, { preserveScroll: true }); }}>
                            <textarea aria-label="Réponse de l’UGP" rows={2} value={reply.data.ugp_response} onChange={(e) => reply.setData('ugp_response', e.target.value)} className="border-dgf-line w-full rounded-[5px] border bg-white px-3 py-2 text-sm dark:bg-white/5" />
                            <Btn type="submit" busy={reply.processing}>Répondre</Btn>
                        </form>
                    )}
                </div>
            )}
        </li>
    );
}
