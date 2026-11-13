import { Head } from '@inertiajs/react';
import { type ReactNode } from 'react';

// Orange field for the areas the photo does not cover on small screens.
const FIELD = 'linear-gradient(118deg, #A84D00 0%, #CF6200 34%, #F47F00 66%, #FF9F33 100%)';
// Photo: « Abidjan Plateau » (January 2025), aerial view of the Plateau business district taken from Tour F,
// with Treichville, the port and the ocean behind. Wikimedia Commons, CC0 (public domain) — credited anyway.
const PHOTO = '/brand/abidjan-plateau-aerien.jpg';

/** Green wave with a white thread along the bottom edge (Côte d'Ivoire colours, not flag stripes). */
function Wave() {
    return (
        <svg viewBox="0 0 1600 140" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[16vh] min-h-24 w-full" aria-hidden focusable="false">
            <defs>
                <linearGradient id="dgf-wave-green" x1="0" x2="1">
                    <stop offset="0" stopColor="#006B32" />
                    <stop offset="0.5" stopColor="#009A44" />
                    <stop offset="1" stopColor="#1DB866" />
                </linearGradient>
            </defs>
            <path d="M0 32 C 260 -28, 470 102, 760 60 S 1250 -28, 1600 38 V140 H0 Z" fill="url(#dgf-wave-green)" />
            <path d="M0 14 C 260 -46, 470 84, 760 42 S 1250 -46, 1600 20" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeOpacity="0.9" vectorEffect="non-scaling-stroke" />
        </svg>
    );
}

/**
 * One continuous entry scene shared by sign-in and two-factor screens, in Côte d'Ivoire colours.
 * ≥ 1024 px: full-screen aerial photo of the Plateau under an orange veil that carries the form on the left and
 * clears toward the business district; green wave at the bottom.
 * < 1024 px: the photo as a top band fading into the orange field, the form below.
 */
export function EntryCanvas({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="relative isolate flex min-h-svh flex-col overflow-hidden text-dgf-ink" style={{ background: FIELD }}>
            <Head title={title} />

            <div className="absolute inset-0 -z-10">
                <div className="fixed inset-0 hidden lg:block">
                    <img src={PHOTO} alt="" className="absolute inset-0 h-full w-full object-cover object-[60%_40%]" />
                    {/* warm grade so the photo sits in the orange/white/green palette */}
                    <div className="absolute inset-0 bg-[#F47F00]/14 mix-blend-multiply" />
                    <div className="absolute inset-0 bg-[linear-gradient(100deg,rgba(150,66,0,0.95)_0%,rgba(196,92,0,0.9)_27%,rgba(236,118,0,0.62)_44%,rgba(244,127,0,0.2)_60%,rgba(244,127,0,0)_76%)]" />
                    <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[rgba(120,50,0,0.3)] to-transparent" />
                    <Wave />
                </div>
                <div className="absolute inset-x-0 top-0 hidden aspect-[16/9] [mask-image:linear-gradient(to_bottom,black_60%,transparent)] sm:block lg:hidden">
                    <img src={PHOTO} alt="" className="h-full w-full object-cover object-[40%_50%]" />
                    <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[rgba(120,50,0,0.45)] to-transparent" />
                </div>
                <div className="absolute inset-x-0 top-0 aspect-square [mask-image:linear-gradient(to_bottom,black_55%,transparent)] sm:hidden">
                    <img src={PHOTO} alt="" className="h-full w-full object-cover object-[38%_55%]" />
                    <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[rgba(120,50,0,0.45)] to-transparent" />
                </div>
            </div>

            <header className="flex items-center justify-between px-5 pt-5 md:px-10 md:pt-7">
                <div className="flex items-center gap-4 text-white [filter:drop-shadow(0_2px_8px_rgba(90,35,0,0.35))]">
                    {/* white version of the official logo (colour removed, shapes unchanged) for the orange field */}
                    <img src="/brand/dgf-blanc.png" alt="Direction Générale des Financements" className="h-14 w-auto md:h-16" />
                    <span aria-hidden className="hidden h-10 w-px bg-white/60 sm:block" />
                    <div className="hidden leading-tight sm:block">
                        <p className="text-[0.82rem] font-semibold">République de Côte d’Ivoire</p>
                        <p className="text-xs text-white/90">DSEPPP · Suivi des projets et programmes</p>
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
                <span>
                    Photo : le Plateau vu depuis la Tour F, janvier 2025 —{' '}
                    <a href="https://commons.wikimedia.org/wiki/File:Abidjan_Plateau.png" className="underline underline-offset-2" target="_blank" rel="noreferrer">
                        Wikimedia Commons
                    </a>
                    , domaine public (CC0)
                </span>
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
