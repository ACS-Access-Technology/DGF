import '../css/app.css';

import { createInertiaApp, router } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';
import { route as routeFn } from 'ziggy-js';
import { AskHost } from './components/dgf/ask';
import { initializeTheme } from './hooks/use-appearance';

declare global {
    const route: typeof routeFn;
}

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) => resolvePageComponent(`./pages/${name}.tsx`, import.meta.glob('./pages/**/*.tsx')),
    setup({ el, App, props }) {
        const root = createRoot(el);

        root.render(
            <>
                <App {...props} />
                <AskHost />
            </>,
        );
    },
    progress: {
        color: '#E98735',
    },
});

// A change of account (sign-out, then another sign-in) empties the cache of prefetched pages: no page of the previous
// account can be shown again to the new one.
let signedIn: number | null | undefined;
router.on('navigate', (event) => {
    const id = (event.detail.page.props as { auth?: { user?: { id?: number } | null } }).auth?.user?.id ?? null;
    if (signedIn !== undefined && id !== signedIn) {
        router.flushAll();
    }
    signedIn = id;
});

// Prefetched pages are kept 30 s: after any saved change (POST, PUT, PATCH, DELETE), drop them so the indicators,
// dashboard and lists opened next are recomputed from the new data instead of shown from the cache.
router.on('finish', (event) => {
    if (event.detail.visit.method !== 'get' && event.detail.visit.completed) {
        router.flushAll();
    }
});

// This will set light / dark mode on load...
initializeTheme();
