import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { Head } from '@inertiajs/react';
import { Moon, Sun } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

/**
 * Real photographs of Abidjan's Plateau, Wikimedia Commons (licences checked, credited on screen).
 * Day set in light mode, night set in dark mode only.
 */
type Slide = { src: string; caption: string; author: string; license: string; url: string; pos: string };
const DAY: Slide[] = [
    { src: '/brand/slides/jour-plateau-aerien.jpg', caption: 'Le Plateau vu depuis la Tour F (2025)', author: 'Wikimedia Commons', license: 'CC0', url: 'https://commons.wikimedia.org/wiki/File:Abidjan_Plateau.png', pos: '60% 40%' },
    { src: '/brand/slides/jour-tours-plateau.jpg', caption: 'Les tours du Plateau et la Tour F (2025)', author: 'Poro26', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Les_tours_au_Plateau_(Abidjan).jpg', pos: '50% 35%' },
    { src: '/brand/slides/jour-cite-administrative.jpg', caption: 'La cité administrative depuis le parvis de la cathédrale (2026)', author: 'Edison McCullen', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Le_Plateau_depuis_le_parvis_de_la_Cath%C3%A9drale_Saint-Paul_%E2%80%93_Abidjan.jpg', pos: '60% 40%' },
    { src: '/brand/slides/jour-plateau-lagune.jpg', caption: 'Le Plateau sur la lagune Ébrié', author: 'RyansWorld', license: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Plateau_2010,_Abidjan.jpg', pos: '62% 55%' },
];
const NIGHT: Slide[] = [
    { src: '/brand/slides/nuit-pont-ado.jpg', caption: 'Le Plateau depuis le pont ADO (2026)', author: 'Edison McCullen', license: 'CC BY 4.0', url: 'https://commons.wikimedia.org/wiki/File:Le_Plateau_depuis_le_Pont_ADO_%E2%80%93_Abidjan.jpg', pos: '55% 40%' },
    { src: '/brand/slides/nuit-pont-ado-ouest.jpg', caption: 'Le Plateau depuis l’extrémité ouest du pont ADO (2026)', author: 'Edison McCullen', license: 'CC BY 4.0', url: 'https://commons.wikimedia.org/wiki/File:Le_Plateau_depuis_l%27extr%C3%A9mit%C3%A9_Ouest_du_Pont_ADO_%E2%80%93_Abidjan.jpg', pos: '55% 45%' },
    { src: '/brand/slides/nuit-treichville.jpg', caption: 'Le Plateau depuis Treichville (2026)', author: 'Edison McCullen', license: 'CC BY 4.0', url: 'https://commons.wikimedia.org/wiki/File:Le_Plateau_depuis_Treichville_%E2%80%93_Abidjan.jpg', pos: '45% 45%' },
];
const INTERVAL = 7000;

// Orange field for the areas the photo does not cover on small screens.
const FIELD = 'linear-gradient(118deg, #A84D00 0%, #CF6200 34%, #F47F00 66%, #FF9F33 100%)';
const FIELD_NIGHT = 'linear-gradient(118deg, #1A120B 0%, #3A1E08 40%, #6E3509 75%, #974A14 100%)';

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

function useIsDark() {
    const { appearance, updateAppearance } = useAppearance();
    const [dark, setDark] = useState(() => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'));
    useEffect(() => setDark(document.documentElement.classList.contains('dark')), [appearance]);
    return { dark, toggle: () => updateAppearance(dark ? 'light' : 'dark') };
}

/** Cross-fading slideshow; only the current and next photos are loaded (low bandwidth). */
function Slideshow({ slides, index, className }: { slides: Slide[]; index: number; className?: string }) {
    return (
        <div className={cn('absolute inset-0', className)}>
            {slides.map((s, i) => {
                const near = i === index || i === (index + 1) % slides.length;
                return near ? (
                    <img key={s.src} src={s.src} alt="" style={{ objectPosition: s.pos }} className={cn('absolute inset-0 h-full w-full object-cover transition-opacity duration-[1400ms] ease-in-out', i === index ? 'opacity-100' : 'opacity-0')} />
                ) : null;
            })}
        </div>
    );
}

/**
 * One continuous entry scene shared by sign-in and two-factor screens, in Côte d'Ivoire colours.
 * ≥ 1024 px: full-screen slideshow under an orange veil (deeper at night) that carries the form; green wave.
 * < 1024 px: the slideshow as a top band fading into the field, the form below.
 */
export function EntryCanvas({ title, children }: { title: string; children: ReactNode }) {
    const { dark, toggle } = useIsDark();
    const slides = dark ? NIGHT : DAY;
    const [index, setIndex] = useState(0);
    const slide = slides[index % slides.length];

    useEffect(() => setIndex(0), [dark]);
    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const timer = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), INTERVAL);
        return () => window.clearInterval(timer);
    }, [slides.length, dark]);

    const veil = dark
        ? 'bg-[linear-gradient(100deg,rgba(26,14,6,0.96)_0%,rgba(60,28,6,0.9)_27%,rgba(110,52,10,0.55)_44%,rgba(120,60,10,0.15)_62%,rgba(0,0,0,0)_78%)]'
        : 'bg-[linear-gradient(100deg,rgba(150,66,0,0.95)_0%,rgba(196,92,0,0.9)_27%,rgba(236,118,0,0.62)_44%,rgba(244,127,0,0.2)_60%,rgba(244,127,0,0)_76%)]';

    return (
        <div className="dgf-entry relative isolate flex min-h-svh flex-col overflow-hidden text-dgf-ink" style={{ background: dark ? FIELD_NIGHT : FIELD }}>
            <Head title={title} />

            <div className="absolute inset-0 -z-10">
                <div className="fixed inset-0 hidden lg:block">
                    <Slideshow slides={slides} index={index % slides.length} />
                    {!dark && <div className="absolute inset-0 bg-[#F47F00]/14 mix-blend-multiply" />}
                    <div className={cn('absolute inset-0', veil)} />
                    <Wave />
                </div>
                <div className="absolute inset-x-0 top-0 hidden aspect-[16/9] [mask-image:linear-gradient(to_bottom,black_60%,transparent)] sm:block lg:hidden">
                    <Slideshow slides={slides} index={index % slides.length} />
                    <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[rgba(80,35,0,0.5)] to-transparent" />
                </div>
                <div className="absolute inset-x-0 top-0 aspect-square [mask-image:linear-gradient(to_bottom,black_55%,transparent)] sm:hidden">
                    <Slideshow slides={slides} index={index % slides.length} />
                    <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[rgba(80,35,0,0.5)] to-transparent" />
                </div>
            </div>

            <header className="flex items-center justify-between gap-4 px-5 pt-5 md:px-10 md:pt-7">
                <div className="flex items-center gap-4 text-white [filter:drop-shadow(0_2px_8px_rgba(90,35,0,0.35))]">
                    {/* official colour logo, on a white plate so its colours stay true on the orange field */}
                    <img src="/brand/dgf.png" alt="Direction Générale des Financements" className="h-14 w-auto rounded-xl bg-white px-2 py-1 md:h-16" />
                    <span aria-hidden className="hidden h-10 w-px bg-white/60 sm:block" />
                    <div className="hidden leading-tight sm:block">
                        <p className="text-[0.82rem] font-semibold">République de Côte d’Ivoire</p>
                        <p className="text-xs text-white/90">DSEPPP · Suivi des projets et programmes</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <div className="hidden items-center gap-1.5 lg:flex" role="group" aria-label="Photos">
                        {slides.map((s, i) => (
                            <button
                                key={s.src}
                                type="button"
                                aria-label={`Photo ${i + 1} : ${s.caption}`}
                                aria-current={i === index % slides.length}
                                onClick={() => setIndex(i)}
                                className={cn('h-2 transition-all', i === index % slides.length ? 'w-7 bg-white' : 'w-2 bg-white/50 hover:bg-white/80')}
                            />
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={toggle}
                        aria-pressed={dark}
                        aria-label={dark ? 'Passer en mode clair (photos de jour)' : 'Passer en mode sombre (photos de nuit)'}
                        title={dark ? 'Mode clair' : 'Mode sombre'}
                        className="flex h-11 items-center gap-2 bg-white/15 px-3 text-sm font-semibold text-white ring-1 ring-white/35 backdrop-blur-md transition hover:bg-white/25"
                    >
                        {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                        <span className="hidden sm:inline">{dark ? 'Jour' : 'Nuit'}</span>
                    </button>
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
                <span aria-live="polite">
                    Photo : {slide.caption} — {slide.author},{' '}
                    <a href={slide.url} className="underline underline-offset-2" target="_blank" rel="noreferrer">
                        Wikimedia Commons
                    </a>
                    , {slide.license}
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
