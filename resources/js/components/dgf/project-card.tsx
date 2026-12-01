import { date, dueIn, moneyShort, pct } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { CircleCheck, Hourglass, TriangleAlert } from 'lucide-react';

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
    attention: 'critique' | 'haute' | 'moyenne' | 'info' | null;
    reasons: string[];
    deadlineStatus: 'depassee' | 'anticipation' | 'annee' | 'lointaine' | 'aucune';
    donors?: string[];
    elapsed?: number | null;
    note?: string | null;
};

/** Project card of the static mock-up: title and donors, elapsed time against money disbursed, then a verdict. */
export function ProjectCard({ row }: { row: ProjectRow }) {
    const elapsed = row.elapsed ?? null;
    const paid = row.rate === null ? null : Number(row.rate);
    const gap = elapsed !== null && paid !== null ? elapsed - paid : null;
    const late = row.deadlineStatus === 'depassee' || row.attention === 'critique' || (gap !== null && gap >= 15);
    const soon = !late && (row.deadlineStatus === 'anticipation' || row.attention === 'haute' || row.attention === 'moyenne' || (gap !== null && gap >= 5));
    const tone = late ? 'text-[#C2560F]' : soon ? 'text-[#9C5118]' : 'text-[#1F6E4A]';
    const bar = late ? 'bg-[#C2560F]' : soon ? 'bg-[#F3B27A]' : 'bg-[#27865B]';
    const Icon = late ? TriangleAlert : soon ? Hourglass : CircleCheck;
    const verdict = row.note ?? row.reasons[0] ?? (late ? 'Décaissement en retard' : soon ? 'À surveiller' : 'Au rythme prévu');

    return (
        <Link href={`/projets/${row.id}`} className="group block rounded-[5px] border border-[#DFE2E7] bg-white px-[18px] py-4 hover:border-[#C5CAD2] hover:bg-[#FCFCFD] dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/[0.07]">
            <div className="flex items-start gap-2.5">
                <p className="min-w-0 flex-1 text-[14.5px] leading-snug font-bold text-dgf-ink group-hover:text-[#9C5118]">
                    {row.title}
                    <small className="mt-0.5 block text-[12.5px] font-normal text-[#5F6B7C]">
                        {[row.sector, `${moneyShort(row.envelope)} FCFA`].filter(Boolean).join(' · ')}
                    </small>
                </p>
                {row.donors && row.donors.length > 0 && (
                    <span className="flex max-w-[46%] flex-wrap justify-end gap-1">
                        {row.donors.slice(0, 2).map((donor) => (
                            <span key={donor} className="rounded-[3px] bg-[#FFF1E5] px-1.5 py-0.5 text-[0.68rem] font-bold text-[#9C5118] dark:bg-[#3B2614] dark:text-[#FFB36B]">
                                {donor}
                            </span>
                        ))}
                    </span>
                )}
            </div>
            <div className="mt-3.5 grid grid-cols-[96px_minmax(0,1fr)_44px] items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-[#5F6B7C]">
                <span>Temps écoulé</span>
                <Bar value={elapsed} color="bg-[#9AA39E]" />
                <strong className="dgf-num text-right text-[13px] text-dgf-ink">{elapsed === null ? '—' : pct(elapsed, 0)}</strong>
                <span>Décaissé</span>
                <Bar value={paid} color={bar} />
                <strong className="dgf-num text-right text-[13px] text-dgf-ink">{paid === null ? '—' : pct(paid, 0)}</strong>
            </div>
            <p className={cn('mt-3 flex items-center gap-2 border-t border-[#EFEEEA] pt-2.5 text-[13px] font-semibold dark:border-white/10', tone)}>
                <Icon className="size-3.5 shrink-0" aria-hidden />
                <span className="min-w-0 truncate">{verdict}</span>
                <span className="ml-auto shrink-0 text-[12px] font-medium text-[#5F6B7C]">{row.deadline ? `limite ${date(row.deadline)}` : dueIn(row.deadline)}</span>
            </p>
        </Link>
    );
}

export function ProjectGrid({ rows }: { rows: ProjectRow[] }) {
    return (
        <div className="grid gap-3.5 sm:grid-cols-2">
            {rows.map((row) => (
                <ProjectCard key={row.id} row={row} />
            ))}
        </div>
    );
}

function Bar({ value, color }: { value: number | null; color: string }) {
    return (
        <span className="block h-[9px] overflow-hidden rounded-full bg-[#ECEEF0] dark:bg-white/10" aria-hidden>
            <span className={cn('block h-full rounded-full', color)} style={{ width: `${Math.min(Math.max(value ?? 0, 0), 100)}%` }} />
        </span>
    );
}
