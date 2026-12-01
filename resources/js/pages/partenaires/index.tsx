import { FilterChip, Initials, TextInput } from '@/components/dgf/form';
import { ModuleTabs } from '@/components/dgf/module-tabs';
import { Empty, PageHead, Tag } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { Link } from '@inertiajs/react';
import { Handshake, Search } from 'lucide-react';
import { useState } from 'react';

type Contact = { name: string; function: string | null; contact: string | null };
type Actor = {
    key: string;
    category: string;
    label: string;
    responsibilities: string;
    projects: { id: number; code: string; title: string }[];
    contacts: Contact[];
    pending: { id: number; subject: string; project: string | null; projectId: number }[];
};

export default function Partners({ actors, categories }: { actors: Actor[]; categories: string[] }) {
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<string | null>(null);
    const q = query.trim().toLowerCase();
    const shown = actors.filter(
        (a) =>
            (!category || a.category === category) &&
            (!q || [a.label, a.responsibilities, ...a.projects.map((p) => `${p.code} ${p.title}`), ...a.contacts.map((c) => c.name)].join(' ').toLowerCase().includes(q)),
    );

    return (
        <AppLayout breadcrumbs={[{ title: 'Partenaires', href: '/partenaires' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={Handshake} title="Partenaires" meta="Acteurs des projets de votre périmètre : rôle, projets, contacts et actions en attente" />
                <ModuleTabs module="partenaires" />
                <div className="flex flex-wrap items-center gap-3">
                    <label className="relative min-w-64 flex-1">
                        <Search className="text-dgf-muted absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
                        <TextInput aria-label="Rechercher un acteur" placeholder="Rechercher un acteur, un projet, un contact" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
                    </label>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par catégorie">
                        {categories.map((c) => (
                            <FilterChip key={c} active={category === c} onClick={() => setCategory(category === c ? null : c)} count={actors.filter((a) => a.category === c).length}>
                                {c}
                            </FilterChip>
                        ))}
                    </div>
                </div>

                {shown.length === 0 ? (
                    <Empty>Aucun acteur ne correspond.</Empty>
                ) : (
                    <ul className="grid gap-4 lg:grid-cols-2">
                        {shown.map((a) => (
                            <li key={a.key} className="border-dgf-line grid content-start gap-3 rounded-3xl border bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <span className="text-dgf-orange-ink text-[0.7rem] font-semibold tracking-wide uppercase">{a.category}</span>
                                        <h2 className="text-dgf-ink font-serif text-lg font-bold break-words">{a.label}</h2>
                                    </div>
                                    {a.pending.length > 0 ? <Tag tone="danger">{a.pending.length} action(s) en attente</Tag> : <Tag tone="done">À jour</Tag>}
                                </div>
                                <p className="text-dgf-muted text-sm">{a.responsibilities}</p>
                                <div className="flex flex-wrap gap-1.5">
                                    {a.projects.length === 0 && <span className="text-dgf-muted text-xs">Aucun projet de votre périmètre</span>}
                                    {a.projects.map((p) => (
                                        <Link
                                            key={p.id}
                                            href={`/projets/${p.id}`}
                                            title={p.title}
                                            className="bg-dgf-orange-wash text-dgf-orange-ink rounded-full px-2.5 py-0.5 text-xs font-semibold hover:underline dark:bg-white/10 dark:text-[#F6B47A]"
                                        >
                                            {p.code} · {p.title}
                                        </Link>
                                    ))}
                                </div>
                                {a.pending.length > 0 && (
                                    <ul className="grid gap-1 text-xs">
                                        {a.pending.map((p) => (
                                            <li key={p.id}>
                                                <Link href={`/projets/${p.projectId}`} className="text-dgf-danger hover:underline">
                                                    {p.project} · {p.subject}
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                <div className="border-dgf-rule grid gap-1.5 border-t pt-3">
                                    {a.contacts.length === 0 && <span className="text-dgf-muted text-xs">Contact non renseigné</span>}
                                    {a.contacts.map((c) => (
                                        <span key={c.name} className="flex items-center gap-2">
                                            <Initials name={c.name} tone="green" className="size-7 text-[0.62rem]" />
                                            <span className="min-w-0">
                                                <span className="text-dgf-ink block text-xs font-semibold">{c.name}</span>
                                                <span className="text-dgf-muted block truncate text-xs">{[c.function, c.contact].filter(Boolean).join(' · ')}</span>
                                            </span>
                                        </span>
                                    ))}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </AppLayout>
    );
}
