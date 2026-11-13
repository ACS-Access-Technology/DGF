import { Link } from '@inertiajs/react';

export default function AuthSimpleLayout({ children, title, description }: { children: React.ReactNode; title?: string; description?: string }) {
    return (
        <div className="bg-dgf-ivory flex min-h-svh flex-col items-center justify-center p-6">
            <div className="border-dgf-line w-full max-w-md rounded-xl border bg-white p-8 shadow-sm">
                <div className="bg-dgf-orange mb-6 h-1.5 rounded-full" />
                <div className="mb-6 flex flex-col items-center gap-3 text-center">
                    <img src="/brand/dgf.png" alt="Direction Générale des Financements" className="h-16 w-auto" />
                    <div>
                        <p className="text-dgf-muted text-xs tracking-wide uppercase">Côte d'Ivoire</p>
                        <h1 className="text-dgf-ink text-xl font-semibold">{title}</h1>
                        <p className="text-dgf-muted mt-1 text-sm">{description}</p>
                    </div>
                </div>
                {children}
                <p className="text-dgf-muted mt-6 text-center text-xs">
                    <Link href="/login">Direction Générale des Financements</Link>
                </p>
            </div>
        </div>
    );
}
