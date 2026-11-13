export default function AppLogo() {
    return (
        <>
            {/* white version of the official logo on the orange sidebar */}
            <img src="/brand/dgf-blanc.png" alt="" className="h-11 w-auto shrink-0 group-data-[collapsible=icon]:h-5" />
            <div className="grid min-w-0 flex-1 border-l border-white/30 pl-2.5 text-left leading-tight text-white group-data-[collapsible=icon]:hidden">
                <span className="truncate text-[0.78rem] font-semibold">Suivi des projets</span>
                <span className="truncate text-[0.68rem] text-white/85">DSEPPP · Côte d’Ivoire</span>
            </div>
        </>
    );
}
