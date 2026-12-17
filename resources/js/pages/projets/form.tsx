import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

type Option = { id: number; label: string };
type Named = { id: number; name: string };
type EditableProject = {
    id: number;
    code: string;
    title: string;
    description: string | null;
    objectives: string | null;
    programme_id: number | null;
    ministry_id: number | null;
    ugp_id: number | null;
    sector_id: number | null;
    total_cost_xof: string | null;
    starts_on: string | null;
    ends_on: string | null;
    responsible_user_id: number | null;
    priority: string | null;
};
type Props = {
    project: EditableProject | null;
    ministries: Option[];
    ugps: Option[];
    sectors: Option[];
    donors: Option[];
    programmes: Named[];
    /** « chef de projet » accounts that can be named */
    users: Named[];
    /** DG, DSEPPP director, deputy director (DT-28) */
    canAssignManager: boolean;
    currencies: { code: string; label: string }[];
};

// Amounts: digits only, anything else typed is dropped (owner request of 26/11/2026).
const digits = (value: string) => value.replace(/\D/g, '');

// Select values are strings; ids arrive as numbers.
const id = (value: number | null | undefined) => (value == null ? '' : String(value));

export default function ProjectForm({ project, ministries, ugps, sectors, donors, programmes, users, currencies, canAssignManager }: Props) {
    const creating = !project;
    const form = useForm({
        code: '',
        title: project?.title ?? '',
        description: project?.description ?? '',
        objectives: project?.objectives ?? '',
        programme_id: id(project?.programme_id),
        ministry_id: id(project?.ministry_id),
        ugp_id: id(project?.ugp_id),
        sector_id: id(project?.sector_id),
        total_cost_xof: project?.total_cost_xof ?? '',
        starts_on: project?.starts_on?.slice(0, 10) ?? '',
        ends_on: project?.ends_on?.slice(0, 10) ?? '',
        responsible_user_id: id(project?.responsible_user_id),
        priority: project?.priority ?? '',
        agreement: {
            donor_id: '',
            reference: '',
            financing_type: 'don',
            currency_code: 'XOF',
            amount_original: '',
            signed_on: '',
            effective_on: '',
            disbursement_deadline: '',
            closing_on: '',
            financial_conditions: '',
            is_counterpart: false,
        },
    });

    // Amounts typed with spaces (« 50 000 000 ») or a decimal comma are sent as plain numbers.
    const amount = (value: string) => value.replace(/\s/g, '').replace(',', '.');

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (creating) {
            form.transform((data) => ({
                ...data,
                total_cost_xof: amount(data.total_cost_xof),
                agreement: { ...data.agreement, amount_original: amount(data.agreement.amount_original) },
            }));
            form.post('/projets');
        } else {
            // The code and the initial agreement are fixed at creation: the server refuses them on an update.
            form.transform((data) => {
                const { code, agreement, ...rest } = data;
                void code;
                void agreement;
                return { ...rest, total_cost_xof: amount(rest.total_cost_xof) };
            });
            form.put(`/projets/${project.id}`);
        }
    };
    // Errors on fields without their own message (dates, UGP, priority…) would otherwise fail silently.
    const errors = Object.values(form.errors as Record<string, string>);

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Projets', href: '/projets' },
                { title: creating ? 'Création' : 'Modification', href: '#' },
            ]}
        >
            <form onSubmit={submit} className="mx-auto grid w-full max-w-[1400px] gap-3 px-4 py-3 md:px-5 md:py-4 min-[1600px]:grid-cols-2">
                <header className="grid min-w-0 gap-1 min-[1600px]:col-span-2">
                    <p className="dgf-eyebrow">Fiche projet</p>
                    <h1 className="text-dgf-ink text-2xl font-bold tracking-[-0.02em]">{creating ? 'Nouvelle fiche projet' : `Modifier ${project.code}`}</h1>
                    <p className="text-dgf-muted text-sm">Un projet est rattaché à un seul ministère et à au moins une convention. Les champs marqués se valident à l’enregistrement.</p>
                </header>
                {errors.length > 0 && (
                    <div role="alert" className="bg-dgf-danger-soft text-dgf-danger min-[1600px]:col-span-2 rounded-[5px] p-3 text-sm">
                        <b>Enregistrement impossible :</b>
                        <ul className="mt-1 list-disc pl-5">
                            {[...new Set(errors)].map((message) => (
                                <li key={message}>{message}</li>
                            ))}
                        </ul>
                    </div>
                )}
                <section className="dgf-panel grid min-w-0 gap-3 p-4">
                    <h2 className="text-dgf-ink text-base font-bold">Identité</h2>
                {creating && (
                    <Field label="Code" error={form.errors.code}>
                        <Input value={form.data.code} onChange={(event) => form.setData('code', event.target.value)} required />
                    </Field>
                )}
                <Field label="Intitulé" error={form.errors.title}>
                    <Input value={form.data.title} onChange={(event) => form.setData('title', event.target.value)} required />
                </Field>
                <Field label="Description">
                    <textarea
                        className="min-h-20 rounded-md border px-3 py-2 text-sm"
                        value={form.data.description}
                        onChange={(event) => form.setData('description', event.target.value)}
                    />
                </Field>
                <Field label="Objectifs">
                    <textarea
                        className="min-h-20 rounded-md border px-3 py-2 text-sm"
                        value={form.data.objectives}
                        onChange={(event) => form.setData('objectives', event.target.value)}
                    />
                </Field>
                </section>
                <section className="dgf-panel grid min-w-0 gap-3 p-4">
                    <h2 className="text-dgf-ink text-base font-bold">Rattachement, coût et calendrier</h2>
                <div className="grid gap-3 md:grid-cols-2">
                    <Field label="Ministère de tutelle" error={form.errors.ministry_id}>
                        <Select value={form.data.ministry_id} onChange={(value) => form.setData('ministry_id', value)} options={ministries} />
                    </Field>
                    <Field label="UGP">
                        <Select value={form.data.ugp_id} onChange={(value) => form.setData('ugp_id', value)} options={ugps} />
                    </Field>
                    <Field label="Secteur">
                        <Select value={form.data.sector_id} onChange={(value) => form.setData('sector_id', value)} options={sectors} />
                    </Field>
                    <Field label="Programme">
                        <Select
                            value={form.data.programme_id}
                            onChange={(value) => form.setData('programme_id', value)}
                            options={programmes.map((item) => ({ id: item.id, label: item.name }))}
                        />
                    </Field>
                    {canAssignManager && (
                        <Field label="Chef de projet" error={form.errors.responsible_user_id}>
                            <Select
                                value={form.data.responsible_user_id}
                                onChange={(value) => form.setData('responsible_user_id', value)}
                                options={users.map((item) => ({ id: item.id, label: item.name }))}
                            />
                        </Field>
                    )}
                    <Field label="Coût total FCFA">
                        <Input
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={form.data.total_cost_xof}
                            onChange={(event) => form.setData('total_cost_xof', digits(event.target.value))}
                        />
                    </Field>
                    <Field label="Début">
                        <Input type="date" value={form.data.starts_on} onChange={(event) => form.setData('starts_on', event.target.value)} />
                    </Field>
                    <Field label="Fin">
                        <Input type="date" value={form.data.ends_on} onChange={(event) => form.setData('ends_on', event.target.value)} />
                    </Field>
                </div>
                </section>
                {creating && (
                    <section className="dgf-panel grid min-w-0 gap-3 p-4 min-[1600px]:col-span-2">
                        <h2 className="text-dgf-ink text-base font-bold break-words">Convention initiale</h2>
                        <div className="grid gap-3 md:grid-cols-2 min-[1600px]:grid-cols-4">
                        <Field label="Bailleur" error={(form.errors as Record<string, string>)['agreement.donor_id']}>
                            <Select
                                value={form.data.agreement.donor_id}
                                onChange={(value) => form.setData('agreement', { ...form.data.agreement, donor_id: value })}
                                options={donors}
                            />
                        </Field>
                        <Field label="Référence">
                            <Input
                                value={form.data.agreement.reference}
                                onChange={(event) => form.setData('agreement', { ...form.data.agreement, reference: event.target.value })}
                                required
                            />
                        </Field>
                        <Field label="Devise">
                            <p className="rounded-md border bg-[#F4F5F7] px-3 py-2 text-sm font-semibold dark:bg-white/5">FCFA (XOF)</p>
                        </Field>
                        <Field label="Montant d’origine" error={(form.errors as Record<string, string>)['agreement.amount_original']}>
                            <Input
                                inputMode="numeric"
                                pattern="[0-9]*"
                                title="Chiffres uniquement"
                                value={form.data.agreement.amount_original}
                                onChange={(event) =>
                                    form.setData('agreement', { ...form.data.agreement, amount_original: digits(event.target.value) })
                                }
                                required
                            />
                        </Field>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2 min-[1600px]:grid-cols-4">
                            <Field label="Signature">
                                <Input
                                    type="date"
                                    value={form.data.agreement.signed_on}
                                    onChange={(event) => form.setData('agreement', { ...form.data.agreement, signed_on: event.target.value })}
                                />
                            </Field>
                            <Field label="Mise en vigueur">
                                <Input
                                    type="date"
                                    value={form.data.agreement.effective_on}
                                    onChange={(event) => form.setData('agreement', { ...form.data.agreement, effective_on: event.target.value })}
                                />
                            </Field>
                            <Field label="Limite de décaissement">
                                <Input
                                    type="date"
                                    value={form.data.agreement.disbursement_deadline}
                                    onChange={(event) =>
                                        form.setData('agreement', { ...form.data.agreement, disbursement_deadline: event.target.value })
                                    }
                                />
                            </Field>
                            <Field label="Clôture prévue">
                                <Input
                                    type="date"
                                    value={form.data.agreement.closing_on}
                                    onChange={(event) => form.setData('agreement', { ...form.data.agreement, closing_on: event.target.value })}
                                />
                            </Field>
                        </div>
                    </section>
                )}
                <Button disabled={form.processing} className="h-11 justify-self-start rounded-[5px] bg-[#E98735] px-5 font-bold text-[#273142] hover:bg-[#d6782c] min-[1600px]:col-span-2">Enregistrer</Button>
            </form>
        </AppLayout>
    );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
    return (
        <label className="grid gap-1.5 text-sm">
            <Label className="text-[0.78rem] font-semibold text-[#4A5363]">{label}</Label>
            {children}
            <InputError message={error} />
        </label>
    );
}

function Select({
    value,
    onChange,
    options,
}: {
    value: string | number;
    onChange: (value: string) => void;
    options: { id: number; label: string }[];
}) {
    return (
        <select className="h-10 w-full rounded-xl border border-[#E3E1DC] bg-[#FAF9F6] px-3 text-sm text-dgf-ink outline-none transition-[border-color,box-shadow] focus:border-dgf-orange focus:bg-white focus:ring-4 focus:ring-dgf-orange/15" value={value} onChange={(event) => onChange(event.target.value)}>
            <option value="">—</option>
            {options.map((option) => (
                <option key={option.id} value={option.id}>
                    {option.label}
                </option>
            ))}
        </select>
    );
}
