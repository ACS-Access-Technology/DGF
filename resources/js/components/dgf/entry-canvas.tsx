import { FinancingBackdrop } from '@/components/dgf/financing-backdrop';
import { Head } from '@inertiajs/react';
import { type ReactNode } from 'react';

// Same orange field as the SVG scene, for the areas the scene does not cover on small screens.
const FIELD = 'linear-gradient(118deg, #A84D00 0%, #CF6200 34%, #F47F00 66%, #FF9F33 100%)';

/**
 * One continuous entry scene shared by sign-in and two-factor screens, in Côte d'Ivoire colours.
 * ≥ 1024 px: orange field + white sheet carrying the project scene + green wave; the surface floats on the orange.
 * < 1024 px: the scene as a band (whole scene on tablets, the white sheet on phones) fading into the orange field.
 */
export function EntryCanvas({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="relative isolate flex min-h-svh flex-col overflow-hidden text-dgf-ink" style={{ background: FIELD }}>
            <Head title={title} />

            <div className="absolute inset-0 -z-10">
                <div className="fixed inset-0 hidden lg:block">
                    <FinancingBackdrop />
                </div>
                <div className="absolute inset-x-0 top-0 hidden aspect-[16/9] [mask-image:linear-gradient(to_bottom,black_62%,transparent_80%)] sm:block lg:hidden">
                    <FinancingBackdrop />
                </div>
                <div className="absolute inset-x-0 top-0 aspect-square [mask-image:linear-gradient(to_bottom,black_58%,transparent_78%)] sm:hidden">
                    <FinancingBackdrop view="700 70 860 860" />
                </div>
            </div>

            <header className="flex items-center justify-between px-5 pt-5 md:px-10 md:pt-7">
                <div className="flex items-center gap-3 rounded-2xl bg-white py-2 pr-4 pl-2 shadow-[0_8px_24px_-12px_rgba(120,50,0,0.45)]">
                    <img src="/brand/dgf.png" alt="" className="h-9 w-auto" />
                    <div className="leading-tight">
                        <p className="font-serif text-[0.95rem] font-semibold">Direction Générale des Financements</p>
                        <p className="text-xs text-dgf-muted">République de Côte d’Ivoire · DSEPPP</p>
                    </div>
                </div>
            </header>

            <main className="flex flex-1 flex-col items-center px-4 pt-[62vw] pb-8 sm:pt-[34vw] lg:items-start lg:justify-center lg:pt-4 lg:pb-24 lg:pl-[8vw]">
                <div className="mb-6 hidden max-w-[430px] lg:block [@media(max-height:780px)]:hidden">
                    <p className="inline-flex items-center gap-2 rounded-full bg-[#00783A] px-3 py-1 text-[0.78rem] font-semibold tracking-[0.08em] text-white uppercase shadow-sm">
                        <span aria-hidden className="size-1.5 rounded-full bg-white" />
                        Financement public du développement
                    </p>
                    <p className="mt-4 font-serif text-[1.95rem] leading-[1.12] font-bold tracking-tight text-white [text-shadow:0_2px_18px_rgba(90,35,0,0.35)]">
                        Chaque convention de l’État,{' '}
                        <span className="relative">
                            du financement au projet.
                            <span aria-hidden className="absolute -bottom-1 left-0 h-1.5 w-full rounded-full bg-gradient-to-r from-[#1DB866] to-[#006B32]" />
                        </span>
                    </p>
                </div>
                {children}
            </main>

            <footer className="flex flex-col gap-1 rounded-t-[36px] bg-gradient-to-r from-[#006B32] via-[#00843D] to-[#009A44] px-6 pt-5 pb-5 text-[0.74rem] font-medium text-white md:flex-row md:justify-between md:px-10 lg:absolute lg:inset-x-0 lg:bottom-0 lg:rounded-none lg:bg-none lg:pb-6">
                <span>Direction Générale des Financements · Direction du Suivi et de l’Évaluation des Projets et Programmes</span>
                <span>Illustration schématique : aucun projet, partenaire ni montant réel.</span>
            </footer>
        </div>
    );
}

/** The floating surface used on the entry scene. */
export function EntrySurface({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
    return (
        <section
            aria-labelledby={labelledBy}
            className="dgf-rise relative w-full max-w-[460px] overflow-hidden rounded-[28px] bg-white p-6 shadow-[0_2px_4px_rgba(32,39,51,0.08),0_40px_80px_-24px_rgba(90,35,0,0.6)] sm:p-8"
        >
            {/* tricolour hairline: orange → white → green, as a soft gradient, not a flag */}
            <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#F47F00] via-[#FFD9AE] to-[#009A44]" />
            {children}
        </section>
    );
}
