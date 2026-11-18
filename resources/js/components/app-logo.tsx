export default function AppLogo() {
    return (
        <>
            {/* official colour logo on the light sidebar; multiply drops its white background */}
            <img src="/brand/dgf.png" alt="" className="h-10 w-auto shrink-0 rounded-lg bg-white/90 p-0.5 group-data-[collapsible=icon]:h-5 dark:hidden" />
            <img src="/brand/dgf-blanc.png" alt="" className="hidden h-10 w-auto shrink-0 group-data-[collapsible=icon]:h-5 dark:block" />
            <div className="grid min-w-0 flex-1 border-l border-[#273142]/15 pl-2.5 text-left leading-tight text-[#273142] group-data-[collapsible=icon]:hidden">
                <span className="truncate text-[0.78rem] font-semibold">Suivi des projets</span>
                <span className="truncate text-[0.68rem] text-[#273142]/80">DSEPPP · Côte d’Ivoire</span>
            </div>
        </>
    );
}
