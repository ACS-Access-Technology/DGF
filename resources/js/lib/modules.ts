import {
    BellRing,
    Briefcase,
    CalendarClock,
    FolderOpen,
    Gauge,
    Gavel,
    HandCoins,
    Hourglass,
    LayoutDashboard,
    Mail,
    Map,
    PlaneTakeoff,
    ReceiptText,
    ShieldCheck,
    Sprout,
    Users,
    type LucideIcon,
} from 'lucide-react';

/** One icon per menu entry (keys from config/dgf.php `menu`). */
export const MODULE_ICONS: Record<string, LucideIcon> = {
    dashboard: LayoutDashboard,
    alertes: BellRing,
    indicateurs: Gauge,
    cartographie: Map,
    projets: Briefcase,
    preparation: Sprout,
    financement: HandCoins,
    exonerations: ReceiptText,
    marches: Gavel,
    echeances: Hourglass,
    recommandations: Users,
    missions: PlaneTakeoff,
    reunions: CalendarClock,
    administration: ShieldCheck,
    ged: FolderOpen,
    courriers: Mail,
};

export const moduleIcon = (key: string): LucideIcon => MODULE_ICONS[key] ?? Briefcase;
