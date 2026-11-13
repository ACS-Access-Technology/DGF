export default function AppLogo() {
    return (
        <>
            {/* official logo; multiply blend drops its white background on the light sidebar */}
            <img src="/brand/dgf.png" alt="" className="h-11 w-auto shrink-0 mix-blend-multiply group-data-[collapsible=icon]:h-5" />
            <div className="grid min-w-0 flex-1 border-l border-[#F3DFC8] pl-2.5 text-left leading-tight text-dgf-ink group-data-[collapsible=icon]:hidden">
                <span className="truncate text-[0.78rem] font-semibold">Suivi des projets</span>
                <span className="truncate text-[0.68rem] text-dgf-muted">DSEPPP · Côte d’Ivoire</span>
            </div>
        </>
    );
}
