import { Btn } from '@/components/dgf/form';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { AlertTriangle, Check, CircleHelp } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * Platform dialogs replacing the browser's confirm() and prompt(): same call shape (a promise), drawn in the DGF style,
 * keyboard-accessible (Radix), with a required field when a reason is mandatory. Mounted once in app.tsx.
 */
type Tone = 'primary' | 'danger' | 'green';
type Request = {
    title: string;
    message?: string;
    confirmLabel?: string;
    tone?: Tone;
    // present for a prompt: the field shown under the message
    input?: { label: string; required?: boolean; defaultValue?: string; multiline?: boolean };
    resolve: (value: string | null) => void;
};

let current: Request | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function open(request: Omit<Request, 'resolve'>): Promise<string | null> {
    return new Promise((resolve) => {
        current?.resolve(null);
        current = { ...request, resolve };
        emit();
    });
}

/** Asks for a confirmation; resolves to true when confirmed. */
export async function confirmDialog(options: { title: string; message?: string; confirmLabel?: string; tone?: Tone }): Promise<boolean> {
    return (await open(options)) !== null;
}

/** Asks for a text (reason, evidence…); resolves to the text, or null when cancelled. */
export function promptDialog(options: {
    title: string;
    message?: string;
    label: string;
    required?: boolean;
    defaultValue?: string;
    confirmLabel?: string;
    tone?: Tone;
    multiline?: boolean;
}): Promise<string | null> {
    const { label, required, defaultValue, multiline = true, ...rest } = options;
    return open({ ...rest, input: { label, required, defaultValue, multiline } });
}

export function AskHost() {
    const request = useSyncExternalStore(
        (l) => {
            listeners.add(l);
            return () => listeners.delete(l);
        },
        () => current,
    );
    const [value, setValue] = useState('');
    useEffect(() => setValue(request?.input?.defaultValue ?? ''), [request]);

    const close = (result: string | null) => {
        request?.resolve(result);
        current = null;
        emit();
    };
    const tone = request?.tone ?? 'primary';
    const Icon = tone === 'danger' ? AlertTriangle : tone === 'green' ? Check : CircleHelp;
    const blocked = !!request?.input?.required && !value.trim();

    return (
        <Dialog open={!!request} onOpenChange={(o) => !o && close(null)}>
            <DialogContent className="rounded-3xl sm:max-w-lg">
                {request && (
                    <form
                        className="grid gap-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (!blocked) close(request.input ? value.trim() : '');
                        }}
                    >
                        <DialogHeader className="flex-row items-start gap-3 text-left">
                            <span
                                aria-hidden
                                className={cn(
                                    'flex size-10 shrink-0 items-center justify-center rounded-xl',
                                    tone === 'danger' ? 'bg-[#FDECEA] text-[#B42318]' : tone === 'green' ? 'bg-[#EAF5EE] text-[#1F6E4A]' : 'bg-[#FFF1E5] text-[#9C5118]',
                                    'dark:bg-white/10',
                                )}
                            >
                                <Icon className="size-5" />
                            </span>
                            <div className="grid gap-1">
                                <DialogTitle className="font-serif text-xl">{request.title}</DialogTitle>
                                {request.message && <DialogDescription>{request.message}</DialogDescription>}
                            </div>
                        </DialogHeader>
                        {request.input && (
                            <label className="grid gap-1.5 text-sm font-semibold">
                                <span>
                                    {request.input.label}
                                    {request.input.required ? <span className="text-dgf-danger"> *</span> : <span className="text-dgf-muted font-normal"> (facultatif)</span>}
                                </span>
                                {request.input.multiline ? (
                                    <textarea
                                        autoFocus
                                        rows={3}
                                        value={value}
                                        onChange={(e) => setValue(e.target.value)}
                                        className="border-dgf-line focus:border-dgf-orange focus:ring-dgf-orange/15 rounded-xl border bg-[#FAF9F6] p-2.5 text-sm font-normal outline-none focus:ring-4 dark:bg-transparent"
                                    />
                                ) : (
                                    <input
                                        autoFocus
                                        value={value}
                                        onChange={(e) => setValue(e.target.value)}
                                        className="border-dgf-line focus:border-dgf-orange focus:ring-dgf-orange/15 h-10 rounded-xl border bg-[#FAF9F6] px-3 text-sm font-normal outline-none focus:ring-4 dark:bg-transparent"
                                    />
                                )}
                            </label>
                        )}
                        <DialogFooter className="gap-2">
                            <Btn type="button" variant="secondary" onClick={() => close(null)}>
                                Annuler
                            </Btn>
                            <Btn type="submit" variant={tone} disabled={blocked} autoFocus={!request.input}>
                                {request.confirmLabel ?? 'Confirmer'}
                            </Btn>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
