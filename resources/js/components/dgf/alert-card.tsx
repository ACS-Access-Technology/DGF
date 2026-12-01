import { promptDialog } from '@/components/dgf/ask';
import { LEVEL, LevelBadge, type Level } from '@/components/dgf/attention';
import { Btn } from '@/components/dgf/form';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { date } from '@/lib/dgf';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import { ArrowUpRight, Check, ChevronsUp, Eye, MessageSquareReply, Send, User } from 'lucide-react';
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
    // PROJECT_BASELINE § 4: category, recommended action, history and the quick action of the profile
    category?: string | null;
    recommended?: string | null;
    history?: { at: string; label: string }[];
    quick?: { label: string; href: string } | null;
    // hypothesis Q35: escalation to the DSEPPP hierarchy and the follow-up it gives
    escalation?: { at: string; by: string | null; note: string | null; answer: string | null; answeredBy: string | null; answeredAt: string | null } | null;
    canEscalate?: boolean;
    canAnswer?: boolean;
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
    // « Relancer l'acteur » belongs to the DSEPPP / DGF context (the server refuses it to external profiles)
    const canRemind = usePage<SharedData>().props.activeContext === 'dseppp';
    const overdue = !!a.actionDue && a.actionDue < new Date().toISOString().slice(0, 10);
    const post = (url: string, data: Record<string, string>) =>
        router.post(url, data, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
            onSuccess: () => setClosing(false),
        });

    const escalate = async () => {
        const note = await promptDialog({
            title: 'Escalader à la hiérarchie ?',
            message: `${a.title}. La direction de la DSEPPP et la Direction générale sont prévenues ; elles donnent une suite inscrite à l’historique.`,
            label: 'Motif de l’escalade',
            required: true,
            confirmLabel: 'Escalader',
        });
        if (note !== null) post(`/alertes/${a.alertId}/escalade`, { note });
    };
    const answer = async () => {
        const text = await promptDialog({
            title: 'Donner suite à l’escalade',
            message: a.escalation?.note ? `Motif : ${a.escalation.note}` : undefined,
            label: 'Suite donnée',
            required: true,
            confirmLabel: 'Enregistrer la suite',
            tone: 'green',
        });
        if (text !== null) post(`/alertes/${a.alertId}/suite`, { answer: text });
    };

    return (
        <article
            className={cn('relative overflow-hidden rounded-2xl border pl-4', done ? 'border-dgf-line bg-white opacity-70 dark:bg-white/[0.03]' : LEVEL[a.level].card)}
            title={a.module ?? undefined}
        >
            <span aria-hidden className={cn('absolute inset-y-0 left-0 w-2', LEVEL[a.level].bar)} />
            <div className="grid gap-2 p-4 pl-2">
                <div className="flex flex-wrap items-center gap-2">
                    <LevelBadge level={a.level} />
                    <h3 className="text-dgf-ink text-base font-bold">{a.title}</h3>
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
                {a.category && <span className="text-dgf-orange-ink text-[0.7rem] font-semibold tracking-wide uppercase">{a.category}</span>}
                {a.detail && <p className="dark:text-dgf-muted text-sm break-words text-[#4A5363]">{a.detail}</p>}
                {a.recommended && !done && (
                    <p className="text-dgf-ink text-sm">
                        <b>Action recommandée :</b> {a.recommended}
                    </p>
                )}
                {a.escalation && (
                    <p className="rounded-xl border border-dgf-orange-soft bg-dgf-orange-wash px-3 py-2 text-xs text-dgf-ink dark:border-white/10 dark:bg-white/[0.04]">
                        <b className="text-dgf-orange-ink">Escaladée le {date(a.escalation.at)}</b>
                        {a.escalation.by && ` par ${a.escalation.by}`}
                        {a.escalation.note && ` : ${a.escalation.note}`}
                        <span className="mt-0.5 block">
                            {a.escalation.answer ? (
                                <>
                                    <b className="text-dgf-green-ink">Suite donnée le {date(a.escalation.answeredAt)}</b>
                                    {a.escalation.answeredBy && ` par ${a.escalation.answeredBy}`} : {a.escalation.answer}
                                </>
                            ) : (
                                <span className="text-dgf-muted">En attente de la suite de la hiérarchie</span>
                            )}
                        </span>
                    </p>
                )}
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
                {a.history && a.history.length > 0 && (
                    <details className="text-dgf-muted text-xs">
                        <summary className="cursor-pointer font-semibold">Historique ({a.history.length})</summary>
                        <ol className="mt-1.5 grid gap-1 pl-4">
                            {a.history.map((h, i) => (
                                <li key={i}>
                                    {date(h.at)} · {h.label}
                                </li>
                            ))}
                        </ol>
                    </details>
                )}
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
                        {a.quick && (
                            <Link href={a.quick.href} className="dgf-btn inline-flex h-8 items-center gap-1.5 bg-[#E98735] px-3 text-xs font-bold text-[#273142]">
                                {a.quick.label} <ArrowUpRight className="size-4" aria-hidden />
                            </Link>
                        )}
                        {a.alertId && (
                            <>
                                {canRemind && (
                                    <Btn
                                        variant="secondary"
                                        icon={Send}
                                        className="h-8 px-3 text-xs"
                                        disabled={busy}
                                        onClick={() => post(`/alertes/${a.alertId}/relance`, {})}
                                    >
                                        Relancer l’acteur
                                    </Btn>
                                )}
                                {a.canEscalate && (
                                    <Btn variant="secondary" icon={ChevronsUp} className="h-8 px-3 text-xs" disabled={busy} onClick={escalate}>
                                        Escalader
                                    </Btn>
                                )}
                                {a.canAnswer && (
                                    <Btn icon={MessageSquareReply} className="h-8 px-3 text-xs" disabled={busy} onClick={answer}>
                                        Donner suite
                                    </Btn>
                                )}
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
