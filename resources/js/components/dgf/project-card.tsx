import { LevelBadge, type Level } from '@/components/dgf/attention';
import { StatusPill } from '@/components/dgf/registre';
import { date, dueIn, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { CalendarClock } from 'lucide-react';

export type ProjectRow = {
    id: number;
    code: string;
    title: string;
    status: string;
    sector: string | null;
    ministry: string | null;
    envelope: string;
    disbursed: string;
    rate: string | null;
    physical: number | null;
    deadline: string | null;
    attention: Level | null;
    reasons: string[];
    deadlineStatus: 'depassee' | 'anticipation' | 'annee' | 'lointaine' | 'aucune';
};

/** One project at a glance: status, the two execution rates, envelope and next disbursement deadline. */
export function ProjectCard({ row }: { row: ProjectRow }) {
    const late = row.deadlineStatus === 'depassee';
    const soon = row.deadlineStatus === 'anticipation';
    return (
        <Link href={`/projets/${row.id}`} className="dgf-panel group flex min-w-0 flex-col gap-4 p-5 transition hover:-translate-y-0.5 hover:border-[#F2C9A2] hover:shadow-[0_14px_30px_-20px_rgba(201,104,30,0.7)]">
            <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-dgf-muted">{row.code}</span>
                    <StatusPill status={row.status} />
                </span>
                {row.attention && <LevelBadge level={row.attention} />}
            </div>
            <div className="min-w-0">
                <h3 className="line-clamp-2 text-[1.02rem] leading-snug font-bold text-dgf-ink group-hover:text-dgf-orange-ink">{row.title}</h3>
                <p className="mt-1 truncate text-xs text-dgf-muted">{[row.sector, row.ministry].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="grid gap-2.5">
                <Rate label="Exécution financière" value={row.rate === null ? null : Number(row.rate)} color="bg-[#E98735]" />
                <Rate label="Exécution physique" value={row.physical} color="bg-[#27865B]" />
            </div>
            <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-[#F1EFEA] pt-3 text-xs dark:border-white/10">
                <div>
                    <dt className="text-dgf-muted">Financement</dt>
                    <dd className="dgf-num mt-0.5 text-sm font-bold text-dgf-ink">{moneyShort(row.envelope)} FCFA</dd>
                </div>
                <div className="text-right">
                    <dt className="inline-flex items-center gap-1 text-dgf-muted">
                        <CalendarClock className="size-3.5" aria-hidden /> Limite de décaissement
                    </dt>
                    <dd className={cn('dgf-num mt-0.5 text-sm font-bold', late ? 'text-dgf-danger' : soon ? 'text-dgf-orange-ink' : 'text-dgf-ink')}>
                        {row.deadline ? date(row.deadline) : '—'}
                        {row.deadline && <span className="block text-xs font-semibold">{dueIn(row.deadline)}</span>}
                    </dd>
                </div>
            </dl>
        </Link>
    );
}

function Rate({ label, value, color }: { label: string; value: number | null; color: string }) {
    return (
        <div>
            <div className="mb-1 flex justify-between text-xs">
                <span className="text-dgf-muted">{label}</span>
                <span className="dgf-num font-bold text-dgf-ink">{value === null ? '—' : pct(value, 1)}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-white/10" aria-hidden>
                <span className={cn('block h-full rounded-full', color)} style={{ width: `${Math.min(value ?? 0, 100)}%` }} />
            </div>
        </div>
    );
}
