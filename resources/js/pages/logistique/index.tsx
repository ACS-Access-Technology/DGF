import { Btn, Field, SelectInput, StatTile, Tabs, TextInput } from '@/components/dgf/form';
import { CountUp } from '@/components/dgf/count-up';
import { DemoNotice, Empty, PageHead, Section, Tag } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { date, dueIn, money } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { router, useForm, usePage } from '@inertiajs/react';
import { Boxes, Car, ClipboardList, Fuel, PackagePlus, ShieldAlert, Truck } from 'lucide-react';
import { useState } from 'react';

type Item = { id: number; code: string; label: string; unit: string; quantity: number; min_quantity: number; movements: { id: number; kind: string; quantity: number; note: string | null; created_at: string }[] };
type Req = { id: number; quantity: number; purpose: string | null; status: string; decision_reason: string | null; created_at: string; item: { id: number; label: string; unit: string; quantity: number }; requester: { id: number; name: string } };
type Vehicle = { id: number; plate: string; model: string; assignee: string | null; assigned_user_id: number | null; mileage: number; insurance_until: string | null; next_service_on: string | null; fuel: { filled_on: string; liters: number; amount: number }[]; fuel_month: number };
type Props = { items: Item[]; requests: Req[]; vehicles: Vehicle[]; users: { id: number; name: string }[]; can: { request: boolean; manage: boolean; validate: boolean } };
type TabKey = 'requests' | 'stock' | 'fleet';

const RSTATUS: Record<string, { label: string; tone: 'warn' | 'progress' | 'done' | 'danger' }> = {
    soumise: { label: 'À valider', tone: 'warn' },
    validee: { label: 'Validée, à livrer', tone: 'progress' },
    livree: { label: 'Livrée', tone: 'done' },
    rejetee: { label: 'Rejetée', tone: 'danger' },
};
const clean = (n: string) => n.replace(/\s*\(démonstration\)/u, '');
const soon = (d: string | null) => d !== null && new Date(d).getTime() - Date.now() < 30 * 86400000;

export default function Logistics({ items, requests, vehicles, users, can }: Props) {
    const [tab, setTab] = useState<TabKey>('requests');
    const low = items.filter((i) => i.quantity <= i.min_quantity);
    const errors = usePage().props.errors as Record<string, string>;
    return (
        <AppLayout breadcrumbs={[{ title: 'Logistique', href: '/logistique' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={Truck} eyebrow="Module 14 · Logistique et moyens généraux" title="Matériel, stocks et parc automobile" meta="Demandes avec validation hiérarchique, mouvements et inventaires, alertes de seuil, véhicules et carburant." />
                <DemoNotice />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatTile icon={ClipboardList} label="Demandes en cours" value={requests.filter((r) => ['soumise', 'validee'].includes(r.status)).length} note={`${requests.filter((r) => r.status === 'soumise').length} à valider`} />
                    <StatTile icon={ShieldAlert} label="Articles sous le seuil" value={low.length} note={low.map((i) => i.label).join(', ') || 'aucun'} tone={low.length ? 'alert' : 'green'} />
                    <StatTile icon={Car} label="Véhicules" value={vehicles.length} note={`${vehicles.filter((v) => soon(v.insurance_until) || soon(v.next_service_on)).length} échéance(s) sous 30 j`} tone="ink" />
                    <StatTile icon={Fuel} label="Carburant du mois" value={money(vehicles.reduce((a, v) => a + v.fuel_month, 0))} note="LOG-04" />
                </div>
                {(errors.quantity || errors.stock_item_id) && <p className="rounded-xl bg-dgf-danger-soft p-3 text-sm font-medium text-dgf-danger">{errors.quantity ?? errors.stock_item_id}</p>}
                <Tabs<TabKey>
                    label="Rubriques"
                    value={tab}
                    onChange={setTab}
                    tabs={[
                        { key: 'requests', label: 'Demandes de matériel', icon: ClipboardList, count: requests.length },
                        { key: 'stock', label: 'Stocks', icon: Boxes, count: items.length },
                        ...(vehicles.length ? [{ key: 'fleet' as TabKey, label: 'Parc automobile', icon: Car, count: vehicles.length }] : []),
                    ]}
                />
                {tab === 'requests' && <Requests items={items} requests={requests} can={can} />}
                {tab === 'stock' && <Stock items={items} can={can} />}
                {tab === 'fleet' && <Fleet vehicles={vehicles} users={users} can={can} />}
            </div>
        </AppLayout>
    );
}

function Requests({ items, requests, can }: { items: Item[]; requests: Req[]; can: Props['can'] }) {
    const form = useForm({ stock_item_id: items[0] ? String(items[0].id) : '', quantity: 1, purpose: '' });
    const decide = (r: Req, status: 'validee' | 'rejetee') => {
        const reason = status === 'rejetee' ? window.prompt('Motif du refus (obligatoire)') : null;
        if (status === 'rejetee' && !reason) return;
        router.post(`/logistique/demandes/${r.id}/decision`, { status, reason }, { preserveScroll: true });
    };
    return (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
            <Section title={can.validate || can.manage ? 'Toutes les demandes' : 'Mes demandes'} aside="LOG-01">
                {requests.length === 0 ? (
                    <Empty>Aucune demande.</Empty>
                ) : (
                    <ul className="-my-1 divide-y divide-[#F1EFEA]">
                        {requests.map((r) => (
                            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold break-words">
                                        {r.quantity} {r.item.unit} · {r.item.label}
                                    </p>
                                    <p className="text-xs break-words text-dgf-muted">
                                        {clean(r.requester.name)} · {date(r.created_at)}
                                        {r.purpose && ` · ${r.purpose}`}
                                        {r.decision_reason && ` · motif : ${r.decision_reason}`}
                                    </p>
                                </div>
                                <span className="flex flex-wrap items-center gap-1.5">
                                    {r.status === 'soumise' && can.validate && (
                                        <>
                                            <Btn variant="green" className="h-8 px-3 text-xs" onClick={() => decide(r, 'validee')}>Valider</Btn>
                                            <Btn variant="danger" className="h-8 px-3 text-xs" onClick={() => decide(r, 'rejetee')}>Refuser</Btn>
                                        </>
                                    )}
                                    {r.status === 'validee' && can.manage && (
                                        <Btn className="h-8 px-3 text-xs" onClick={() => router.post(`/logistique/demandes/${r.id}/livrer`, {}, { preserveScroll: true })}>Livrer</Btn>
                                    )}
                                    {!(r.status === 'soumise' && can.validate) && <Tag tone={RSTATUS[r.status].tone}>{RSTATUS[r.status].label}</Tag>}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </Section>
            {can.request && (
                <Section title="Nouvelle demande">
                    <form
                        className="grid gap-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post('/logistique/demandes', { preserveScroll: true, onSuccess: () => form.reset('purpose') });
                        }}
                    >
                        <Field label="Article" error={form.errors.stock_item_id}>
                            {(id) => (
                                <SelectInput id={id} value={form.data.stock_item_id} onChange={(e) => form.setData('stock_item_id', e.target.value)}>
                                    {items.map((i) => (
                                        <option key={i.id} value={i.id}>
                                            {i.label}
                                        </option>
                                    ))}
                                </SelectInput>
                            )}
                        </Field>
                        <Field label="Quantité" error={form.errors.quantity}>{(id) => <TextInput id={id} type="number" min={1} value={form.data.quantity} onChange={(e) => form.setData('quantity', Number(e.target.value))} />}</Field>
                        <Field label="Objet">{(id) => <TextInput id={id} value={form.data.purpose} onChange={(e) => form.setData('purpose', e.target.value)} />}</Field>
                        <Btn type="submit" busy={form.processing}>Envoyer la demande</Btn>
                    </form>
                </Section>
            )}
        </div>
    );
}

function Stock({ items, can }: { items: Item[]; can: Props['can'] }) {
    const [target, setTarget] = useState<{ id: number; kind: 'entree' | 'inventaire' } | null>(null);
    const form = useForm({ kind: 'entree', quantity: 0, note: '' });
    return (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {items.map((i) => {
                const low = i.quantity <= i.min_quantity;
                const ratio = Math.min(i.quantity / Math.max(i.min_quantity * 3, 1), 1);
                return (
                    <article key={i.id} className="dgf-panel flex min-w-0 flex-col gap-2 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="min-w-0 flex-1 text-sm font-semibold break-words">{i.label}</p>
                            {low && <Tag tone="danger">Seuil atteint</Tag>}
                        </div>
                        <p className="dgf-num font-serif text-2xl font-bold">
                            <CountUp value={i.quantity} /> <span className="text-sm font-medium text-dgf-muted">{i.unit}</span>
                        </p>
                        <span className="h-2 rounded-full bg-[#F1EFEA]">
                            <span className={cn('block h-full rounded-full', low ? 'bg-dgf-danger' : 'bg-[#E98735]')} style={{ width: `${ratio * 100}%` }} />
                        </span>
                        <p className="text-xs text-dgf-muted">seuil minimal {i.min_quantity} · {i.code}</p>
                        {can.manage && target?.id !== i.id && (
                            <div className="mt-auto flex flex-wrap gap-1.5">
                                <Btn variant="secondary" className="h-8 px-2.5 text-xs" icon={PackagePlus} onClick={() => { setTarget({ id: i.id, kind: 'entree' }); form.setData({ kind: 'entree', quantity: 0, note: '' }); }}>Entrée</Btn>
                                <Btn variant="secondary" className="h-8 px-2.5 text-xs" onClick={() => { setTarget({ id: i.id, kind: 'inventaire' }); form.setData({ kind: 'inventaire', quantity: i.quantity, note: '' }); }}>Inventaire</Btn>
                            </div>
                        )}
                        {target?.id === i.id && (
                            <form
                                className="mt-auto grid gap-2"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    form.post(`/logistique/articles/${i.id}/mouvement`, { preserveScroll: true, onSuccess: () => setTarget(null) });
                                }}
                            >
                                <TextInput aria-label={target.kind === 'entree' ? 'Quantité reçue' : 'Quantité comptée'} type="number" min={0} value={form.data.quantity} onChange={(e) => form.setData('quantity', Number(e.target.value))} />
                                <span className="flex gap-1.5">
                                    <Btn type="submit" className="h-8 flex-1 px-2 text-xs" busy={form.processing}>{target.kind === 'entree' ? 'Enregistrer l’entrée' : 'Valider le comptage'}</Btn>
                                    <Btn type="button" variant="ghost" className="h-8 px-2 text-xs" onClick={() => setTarget(null)}>Annuler</Btn>
                                </span>
                            </form>
                        )}
                        {i.movements.length > 0 && (
                            <ul className="border-t border-[#F1EFEA] pt-2 text-[0.7rem] text-dgf-muted">
                                {i.movements.slice(0, 3).map((m) => (
                                    <li key={m.id} className="break-words">
                                        <span className={cn('font-semibold', m.quantity >= 0 ? 'text-dgf-green-ink' : 'text-[#9C5118]')}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</span> {m.kind} · {date(m.created_at)}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </article>
                );
            })}
        </div>
    );
}

function Fleet({ vehicles, users, can }: { vehicles: Vehicle[]; users: Props['users']; can: Props['can'] }) {
    const [fuelFor, setFuelFor] = useState<number | null>(null);
    const fuel = useForm({ filled_on: new Date().toISOString().slice(0, 10), liters: '', amount_xof: '' });
    return (
        <div className="grid gap-4 md:grid-cols-2">
            {vehicles.map((v) => (
                <article key={v.id} className="dgf-panel flex min-w-0 flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                            <p className="font-mono text-sm font-bold">{v.plate}</p>
                            <p className="text-sm break-words text-dgf-muted">{v.model}</p>
                        </div>
                        <span className="text-xs text-dgf-muted">{v.mileage.toLocaleString('fr-FR')} km</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                        <p className={cn('rounded-xl p-2', soon(v.insurance_until) ? 'bg-dgf-danger-soft text-dgf-danger' : 'bg-[#FAF9F6]')}>
                            Assurance <b className="block">{date(v.insurance_until)}</b>
                            {dueIn(v.insurance_until)}
                        </p>
                        <p className={cn('rounded-xl p-2', soon(v.next_service_on) ? 'bg-dgf-warn-soft text-dgf-warn' : 'bg-[#FAF9F6]')}>
                            Entretien <b className="block">{date(v.next_service_on)}</b>
                            {dueIn(v.next_service_on)}
                        </p>
                    </div>
                    {can.manage ? (
                        <label className="grid gap-1 text-xs font-semibold text-dgf-muted">
                            Affecté à
                            <SelectInput value={v.assigned_user_id ?? ''} onChange={(e) => router.post(`/logistique/vehicules/${v.id}/affectation`, { assigned_user_id: e.target.value || null }, { preserveScroll: true })} className="h-9 text-sm">
                                <option value="">Pool (non affecté)</option>
                                {users.map((u) => (
                                    <option key={u.id} value={u.id}>
                                        {clean(u.name)}
                                    </option>
                                ))}
                            </SelectInput>
                        </label>
                    ) : (
                        <p className="text-sm">Affecté à : {v.assignee ? clean(v.assignee) : 'pool'}</p>
                    )}
                    <div>
                        <p className="mb-1 text-xs font-semibold text-dgf-muted">Derniers pleins · {money(v.fuel_month)} ce mois</p>
                        <div className="flex h-12 items-end gap-1">
                            {[...v.fuel].reverse().map((f, i) => (
                                <span key={i} title={`${date(f.filled_on)} : ${f.liters} L, ${money(f.amount)}`} className="flex-1 rounded-t-sm bg-[#F19A50]" style={{ height: `${(f.liters / 90) * 100}%` }} />
                            ))}
                        </div>
                    </div>
                    {can.manage &&
                        (fuelFor === v.id ? (
                            <form
                                className="grid gap-2 sm:grid-cols-3"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    fuel.post(`/logistique/vehicules/${v.id}/carburant`, { preserveScroll: true, onSuccess: () => setFuelFor(null) });
                                }}
                            >
                                <TextInput aria-label="Date" type="date" value={fuel.data.filled_on} onChange={(e) => fuel.setData('filled_on', e.target.value)} />
                                <TextInput aria-label="Litres" placeholder="Litres" inputMode="decimal" value={fuel.data.liters} onChange={(e) => fuel.setData('liters', e.target.value)} />
                                <TextInput aria-label="Montant FCFA" placeholder="FCFA" inputMode="numeric" value={fuel.data.amount_xof} onChange={(e) => fuel.setData('amount_xof', e.target.value)} />
                                <Btn type="submit" className="sm:col-span-3" busy={fuel.processing}>Enregistrer le plein</Btn>
                            </form>
                        ) : (
                            <Btn variant="secondary" icon={Fuel} onClick={() => setFuelFor(v.id)}>Saisir un plein</Btn>
                        ))}
                </article>
            ))}
        </div>
    );
}
