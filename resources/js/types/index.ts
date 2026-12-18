import { LucideIcon } from 'lucide-react';

export interface Auth {
    user: User;
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}

export interface NavGroup {
    title: string;
    items: NavItem[];
}

export interface NavItem {
    title: string;
    url: string;
    icon?: LucideIcon | null;
    isActive?: boolean;
}

export interface SharedData {
    name: string;
    quote: { message: string; author: string };
    auth: Auth;
    moduleTabs?: Record<string, { label: string; url: string }[]>;
    navigation?: { group: string; key: string | null; collapsible: boolean; items: { key: string; title: string; url: string; match: string[] }[] }[];
    announcement?: { title: string; body: string } | null;
    context?: string | null;
    contexts?: Record<string, string>;
    activeContext?: string | null;
    unreadNotifications: number;
    alertCounts?: Partial<Record<'critique' | 'haute' | 'moyenne' | 'information', number>>;
    environment?: string | null;
    institution?: string;
    [key: string]: unknown;
}

export interface User {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown; // This allows for additional properties...
}
