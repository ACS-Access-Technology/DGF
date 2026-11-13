export default function AppLogo() {
    return (
        <>
            <img src="/brand/dgf.png" alt="" className="h-8 w-auto shrink-0" />
            <div className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate font-serif text-[0.95rem] font-semibold text-dgf-ink">Direction Générale</span>
                <span className="truncate text-[0.7rem] font-medium tracking-wide text-dgf-muted">des Financements · DSEPPP</span>
            </div>
        </>
    );
}
