import { LEVEL, LevelBadge, type Level } from '@/components/dgf/attention';
import { Btn } from '@/components/dgf/form';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { Link, router } from '@inertiajs/react';
import { ArrowUpRight, Check, Eye, Send, User } from 'lucide-react';
import { useState } from 'react';

export type AlertCardData = {
    alertId: number | null;
    level: Level;
    title: string;
    detail: string | null;
    responsible: string | null;
    actionDue: string | null;
    module: string | null;
    href?: string | null;
    project?: { code: string; title: string } | null;
    status?: string;
    remindedAt?: string | null;
    closingComment?: string | null;
};

/**
 * One alert with the six elements of the specification (01 § 5.2): severity, short title, figured sentence,
 * who must act, action due date, and the actions « Voir le dossier », « Relancer », « Marquer comme traitée » (comment required).
 */
export function AlertCard({ a, canAct = true }: { a: AlertCardData; canAct?: boolean }) {
    const [closing, setClosing] = useState(false);
    const [comment, setComment] = useState('');
    const [busy, setBusy] = useState(false);
    const done = a.status === 'traitee';
    const overdue = !!a.actionDue && a.actionDue < new Date().toISOString().slice(0, 10);
    const post = (url: string, data: Record<string, string>) =>
        router.post(url, data, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
            onSuccess: () => setClosing(false),
        });

    return (
        <article
            className={cn('border-dgf-line relative overflow-hidden rounded-2xl border bg-white pl-4 dark:bg-white/[0.03]', done && 'opacity-70')}
            title={a.module ?? undefined}
        >
            <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1.5', LEVEL[a.level].bar)} />
            <div className="grid gap-2 p-4 pl-2">
                <div className="flex flex-wrap items-center gap-2">
                    <LevelBadge level={a.level} />
                    <h3 className="text-dgf-ink text-[0.95rem] font-semibold">{a.title}</h3>
                    {a.project && (
                        <Link
                            href={a.href ?? '#'}
                            className="rounded-md bg-[#273142] px-1.5 py-0.5 font-mono text-[0.7rem] font-semibold text-white dark:bg-white/15"
                            title={a.project.title}
                        >
                            {a.project.code}
                        </Link>
                    )}
                    {a.status === 'prise_en_compte' && <span className="text-dgf-muted text-xs">· prise en compte</span>}
                </div>
                {a.detail && <p className="dark:text-dgf-muted text-sm break-words text-[#4A5363]">{a.detail}</p>}
                <div className="text-dgf-muted flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <span className="inline-flex items-center gap-1">
                        <User className="size-3.5" aria-hidden /> {a.responsible ?? 'Responsable non renseigné'}
                    </span>
                    {a.actionDue && !done && (
                        <span className={cn('font-semibold', overdue ? 'text-dgf-danger' : 'text-dgf-orange-ink')}>
                            {overdue ? `Action attendue depuis le ${date(a.actionDue)}` : `Agir avant le ${date(a.actionDue)}`}
                        </span>
                    )}
                    {a.remindedAt && <span>relancé le {date(a.remindedAt)}</span>}
                    {done && a.closingComment && <span>Traitée : {a.closingComment}</span>}
                </div>
                {canAct && !done && (
                    <div className="border-dgf-rule mt-1 flex flex-wrap justify-end gap-2 border-t pt-3">
                        {a.href && (
                            <Link
                                href={a.href}
                                className="dgf-btn border-dgf-line hover:border-dgf-orange inline-flex h-8 items-center gap-1.5 border px-3 text-xs font-semibold"
                            >
                                Voir le dossier <ArrowUpRight className="size-4" aria-hidden />
                            </Link>
                        )}
                        {a.alertId && (
                            <>
                                <Btn
                                    variant="secondary"
                                    icon={Send}
                                    className="h-8 px-3 text-xs"
                                    disabled={busy}
                                    onClick={() => post(`/alertes/${a.alertId}/relance`, {})}
                                >
                                    Relancer
                                </Btn>
                                {a.status === 'nouvelle' && (
                                    <Btn
                                        variant="secondary"
                                        icon={Eye}
                                        className="h-8 px-3 text-xs"
                                        disabled={busy}
                                        onClick={() => post(`/alertes/${a.alertId}`, { status: 'prise_en_compte' })}
                                    >
                                        Prendre en compte
                                    </Btn>
                                )}
                                <Btn variant="green" icon={Check} className="h-8 px-3 text-xs" onClick={() => setClosing(true)}>
                                    Marquer comme traitée
                                </Btn>
                            </>
                        )}
                    </div>
                )}
            </div>
            <Dialog open={closing} onOpenChange={(v) => !busy && setClosing(v)}>
                <DialogContent className="rounded-3xl sm:max-w-lg">
                    <DialogHeader className="text-left">
                        <DialogTitle className="font-serif text-xl">Marquer l’alerte comme traitée</DialogTitle>
                        <DialogDescription>
                            {a.title}. Le commentaire est obligatoire et inscrit au journal ; si la cause persiste, l’alerte se rouvrira.
                        </DialogDescription>
                    </DialogHeader>
                    <label className="grid gap-1 text-sm font-medium">
                        Commentaire
                        <textarea
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            rows={3}
                            className="border-dgf-line rounded-xl border p-2 text-sm dark:bg-transparent"
                            required
                        />
                    </label>
                    <DialogFooter className="gap-2">
                        <Btn variant="secondary" disabled={busy} onClick={() => setClosing(false)}>
                            Annuler
                        </Btn>
                        <Btn
                            variant="green"
                            icon={Check}
                            busy={busy}
                            disabled={!comment.trim()}
                            onClick={() => post(`/alertes/${a.alertId}`, { status: 'traitee', comment })}
                        >
                            Marquer comme traitée
                        </Btn>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </article>
    );
}
