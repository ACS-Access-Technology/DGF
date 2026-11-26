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
    users: Named[];
    currencies: { code: string; label: string }[];
};

// Amounts: digits only, anything else typed is dropped (owner request of 26/11/2026).
const digits = (value: string) => value.replace(/\D/g, '');

// Select values are strings; ids arrive as numbers.
const id = (value: number | null | undefined) => (value == null ? '' : String(value));

export default function ProjectForm({ project, ministries, ugps, sectors, donors, programmes, users, currencies }: Props) {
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
            <form onSubmit={submit} className="mx-auto grid max-w-3xl gap-4 p-4">
                <h1 className="text-xl font-semibold">{creating ? 'Nouvelle fiche projet' : `Modifier ${project.code}`}</h1>
                <p className="text-dgf-muted text-sm">Un projet est rattaché à un seul ministère et à au moins une convention.</p>
                {errors.length > 0 && (
                    <div role="alert" className="bg-dgf-danger-soft text-dgf-danger rounded-xl p-3 text-sm">
                        <b>Enregistrement impossible :</b>
                        <ul className="mt-1 list-disc pl-5">
                            {[...new Set(errors)].map((message) => (
                                <li key={message}>{message}</li>
                            ))}
                        </ul>
                    </div>
                )}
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
                    <Field label="Responsable DSEPPP">
                        <Select
                            value={form.data.responsible_user_id}
                            onChange={(value) => form.setData('responsible_user_id', value)}
                            options={users.map((item) => ({ id: item.id, label: item.name }))}
                        />
                    </Field>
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
                {creating && (
                    <fieldset className="grid gap-3 rounded-lg border bg-white p-4">
                        <legend className="px-1 text-sm font-semibold">Convention initiale</legend>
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
                            <select
                                className="rounded-md border px-3 py-2 text-sm"
                                value={form.data.agreement.currency_code}
                                onChange={(event) => form.setData('agreement', { ...form.data.agreement, currency_code: event.target.value })}
                            >
                                {currencies.map((item) => (
                                    <option key={item.code} value={item.code}>
                                        {item.code} — {item.label}
                                    </option>
                                ))}
                            </select>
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
                        <div className="grid gap-3 md:grid-cols-2">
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
                    </fieldset>
                )}
                <Button disabled={form.processing}>Enregistrer</Button>
            </form>
        </AppLayout>
    );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
    return (
        <label className="grid gap-1 text-sm">
            <Label>{label}</Label>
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
        <select className="rounded-md border px-3 py-2 text-sm" value={value} onChange={(event) => onChange(event.target.value)}>
            <option value="">—</option>
            {options.map((option) => (
                <option key={option.id} value={option.id}>
                    {option.label}
                </option>
            ))}
        </select>
    );
}
