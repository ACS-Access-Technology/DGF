import {
    BellRing,
    Briefcase,
    CalendarClock,
    FileBarChart2,
    FolderOpen,
    Gauge,
    Gavel,
    Headset,
    IdCard,
    LayoutDashboard,
    Mail,
    Map,
    PlaneTakeoff,
    QrCode,
    ReceiptText,
    ShieldCheck,
    Truck,
    type LucideIcon,
} from 'lucide-react';

/** One icon per CDC module (keys from config/dgf.php `modules`), plus the dashboard and alerts. */
export const MODULE_ICONS: Record<string, LucideIcon> = {
    dashboard: LayoutDashboard,
    alertes: BellRing,
    administration: ShieldCheck,
    ged: FolderOpen,
    courriers: Mail,
    projets: Briefcase,
    indicateurs: Gauge,
    marches: Gavel,
    exonerations: ReceiptText,
    missions: PlaneTakeoff,
    reunions: CalendarClock,
    cartographie: Map,
    rapports: FileBarChart2,
    presences: QrCode,
    rh: IdCard,
    logistique: Truck,
    informatique: Headset,
};

export const moduleIcon = (key: string): LucideIcon => MODULE_ICONS[key] ?? Briefcase;
