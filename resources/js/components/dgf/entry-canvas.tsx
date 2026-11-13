import { FinancingBackdrop } from '@/components/dgf/financing-backdrop';
import { Head } from '@inertiajs/react';
import { type ReactNode } from 'react';

/**
 * One continuous entry scene shared by sign-in and two-factor screens.
 * ≥ 1024 px: the financing scene fills the viewport; the surface floats left of the map in a calm zone.
 * 640–1023 px: the whole scene as an edge-to-edge band; < 640 px: the country alone, square crop.
 */
export function EntryCanvas({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="relative isolate flex min-h-svh flex-col overflow-hidden bg-dgf-paper text-dgf-ink">
            <Head title={title} />

            <div className="absolute inset-0 -z-10">
                <div className="absolute inset-0 hidden lg:block">
                    <FinancingBackdrop />
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_24%_62%_at_26%_54%,rgba(255,252,248,0.97)_0%,rgba(255,252,248,0.9)_45%,rgba(255,252,248,0.35)_80%,rgba(255,252,248,0)_100%)]" />
                </div>
                <div className="absolute inset-x-0 top-0 hidden aspect-[16/9] sm:block lg:hidden">
                    <FinancingBackdrop />
                    <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(255,252,248,0)_55%,rgba(255,252,248,1)_100%)]" />
                </div>
                <div className="absolute inset-x-0 top-0 aspect-square sm:hidden">
                    <FinancingBackdrop view="690 40 780 800" />
                    <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(255,252,248,0)_55%,rgba(255,252,248,1)_100%)]" />
                </div>
            </div>

            <header className="flex items-center justify-between px-5 pt-5 md:px-10 md:pt-7">
                <div className="flex items-center gap-3 rounded-lg bg-white/85 py-1.5 pr-3 pl-1.5 backdrop-blur-sm">
                    <img src="/brand/dgf.png" alt="" className="h-9 w-auto" />
                    <div className="leading-tight">
                        <p className="font-serif text-[0.95rem] font-semibold">Direction Générale des Financements</p>
                        <p className="text-xs text-dgf-muted">République de Côte d’Ivoire · DSEPPP</p>
                    </div>
                </div>
            </header>

            <main className="flex flex-1 flex-col items-center px-4 pt-[62vw] pb-6 sm:pt-[34vw] lg:items-start lg:justify-center lg:pt-6 lg:pl-[11vw]">
                <div className="mb-6 hidden max-w-[440px] lg:block [@media(max-height:780px)]:hidden">
                    <p className="text-[0.78rem] font-semibold tracking-[0.12em] text-dgf-orange-ink uppercase">Financement public du développement</p>
                    <p className="mt-2 font-serif text-[2.05rem] leading-tight font-semibold tracking-tight">
                        Chaque convention de l’État, <span className="text-dgf-orange-ink">du financement au projet.</span>
                    </p>
                </div>
                {children}
            </main>

            <footer className="flex flex-col gap-1 px-5 pb-5 text-[0.72rem] text-dgf-muted md:flex-row md:justify-between md:px-10 md:pb-6">
                <span>Direction Générale des Financements · Direction du Suivi et de l’Évaluation des Projets et Programmes</span>
                <span>Illustration : géographie réelle, flux et montants schématiques, sans données réelles.</span>
            </footer>
        </div>
    );
}

/** The floating surface used on the entry scene. */
export function EntrySurface({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
    return (
        <section
            aria-labelledby={labelledBy}
            className="dgf-rise w-full max-w-[440px] rounded-xl border border-dgf-line bg-white/96 p-6 shadow-[0_1px_2px_rgba(32,39,51,0.06),0_28px_60px_-18px_rgba(140,70,0,0.28)] backdrop-blur-sm sm:p-8"
        >
            {children}
        </section>
    );
}
