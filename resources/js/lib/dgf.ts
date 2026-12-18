// Shared DGF vocabulary: lifecycle, formats (CDC § 3.4 / § 6.9: JJ/MM/AAAA, thousands separator, currency).

export const LIFECYCLE = [
    { key: 'en_maturation', label: 'En maturation', short: 'Maturation' },
    { key: 'en_preparation', label: 'En préparation', short: 'Préparation' },
    { key: 'en_negociation', label: 'En évaluation et négociation', short: 'Négociation' },
    { key: 'en_approbation', label: 'En approbation', short: 'Approbation' },
    { key: 'signe', label: 'Signé', short: 'Signé' },
    { key: 'en_vigueur', label: 'En vigueur', short: 'En vigueur' },
    { key: 'en_execution', label: 'En exécution', short: 'Exécution' },
    { key: 'suspendu', label: 'Suspendu', short: 'Suspendu' },
    { key: 'proroge', label: 'Prorogé', short: 'Prorogé' },
    { key: 'en_cloture', label: 'En clôture', short: 'Clôture' },
    { key: 'cloture', label: 'Clôturé', short: 'Clôturé' },
] as const;

export type ProjectStatus = (typeof LIFECYCLE)[number]['key'];

/** The four steps before signature (owner's note « Cycle de vie d'un projet DGF »): nothing is signed yet. */
export const isPreSignature = (status: string) => ['en_maturation', 'en_preparation', 'en_negociation', 'en_approbation'].includes(status);

export const statusLabel = (status: string) => LIFECYCLE.find((s) => s.key === status)?.label ?? status;

/** Tone drives the status pill; green only for completed/valid states, red only for a blocking state. */
export const statusTone = (status: string): 'neutral' | 'progress' | 'active' | 'warn' | 'danger' | 'done' =>
    (
        ({
            en_maturation: 'neutral',
            en_preparation: 'neutral',
            en_negociation: 'progress',
            en_approbation: 'progress',
            signe: 'progress',
            en_vigueur: 'progress',
            en_execution: 'active',
            suspendu: 'danger',
            proroge: 'warn',
            en_cloture: 'progress',
            cloture: 'done',
        }) as const
    )[status as ProjectStatus] ?? 'neutral';

const nf1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Full amount, no decimals: « 1.522.544.433 FCFA ». The dot groups the thousands. */
export const money = (value: number | string | null | undefined, currency = 'FCFA') => {
    if (value === null || value === undefined || value === '') return '—';
    const n = Number(value);
    const body = Math.trunc(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${n < 0 ? '-' : ''}${body} ${currency}`;
};

/** Compact amount for headline figures: « 12,4 Md », « 845,0 M ». */
export const moneyShort = (value: number | string | null | undefined) => {
    if (value === null || value === undefined || value === '') return '—';
    const n = Number(value);
    const abs = Math.abs(n);
    if (abs >= 1e9) return `${nf1.format(n / 1e9)} Md`;
    if (abs >= 1e6) return `${nf1.format(n / 1e6)} M`;
    const body = Math.trunc(abs).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${n < 0 ? '-' : ''}${body}`;
};

export const pct = (value: number | string | null | undefined, digits = 1) =>
    value === null || value === undefined || value === ''
        ? '—'
        : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(Number(value))} %`;

/** ISO date (YYYY-MM-DD or full ISO) to JJ/MM/AAAA without timezone drift. */
export const date = (value: string | null | undefined) => {
    if (!value) return '—';
    const [y, m, d] = value.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
};

/** Signed day distance from today, phrased for deadlines. */
export const dueIn = (value: string | null | undefined) => {
    if (!value) return '';
    const days = Math.round((new Date(value.slice(0, 10)).getTime() - new Date(new Date().toDateString()).getTime()) / 86400000);
    if (days === 0) return 'aujourd’hui';
    if (days < 0) return `dépassée de ${-days} j`;
    if (days < 60) return `dans ${days} j`;
    return `dans ${Math.round(days / 30)} mois`;
};

/** Status chips of the correspondence registers. */

export const MAIL_TONE: Record<string, string> = {
    enregistre: 'bg-[#EEF0F3] text-[#3A4354]',
    impute: 'bg-[#FFF1E5] text-[#9C5118]',
    traite: 'bg-[#EAF5EE] text-[#1F6E4A]',
    en_circuit: 'bg-[#FDF3D8] text-[#7A5B00]',
    valide: 'bg-[#E3F1E9] text-[#1F6E4A]',
    rejete: 'bg-[#FDECEA] text-[#B42318]',
    clos: 'bg-[#27865B] text-white',
};
