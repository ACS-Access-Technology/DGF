export default function AppLogo() {
    return (
        <>
            <img src="/brand/dgf.png" alt="Direction Générale des Financements" className="h-8 w-auto" />
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="mb-0.5 truncate leading-none font-semibold">DGF</span>
                <span className="truncate text-xs text-dgf-muted">Suivi des projets</span>
            </div>
        </>
    );
}
