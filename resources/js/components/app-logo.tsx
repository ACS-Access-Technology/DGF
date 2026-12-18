export default function AppLogo() {
    return (
        <>
            {/* official colour logo in every theme: on a white plate in dark mode so its colours stay true */}
            <img src="/brand/dgf.png" alt="" className="h-10 w-auto shrink-0 mix-blend-multiply group-data-[collapsible=icon]:h-5 dark:rounded-md dark:bg-white dark:p-0.5 dark:mix-blend-normal" />
            <div className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate text-[0.82rem] font-bold text-[#273142] dark:text-white">Suivi des projets</span>
                <span className="truncate text-[0.68rem] text-[#7B8494] dark:text-white/60">DSEPPP · Côte d’Ivoire</span>
            </div>
        </>
    );
}
