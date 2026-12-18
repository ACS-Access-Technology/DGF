import { ModuleTabs } from '@/components/dgf/module-tabs';
import { type MapProject, type MapZone, ProjectMap } from '@/components/dgf/project-map';
import { PageHead } from '@/components/dgf/registre';
import AppLayout from '@/layouts/app-layout';
import { moneyShort } from '@/lib/dgf';
import { Map as MapIcon } from 'lucide-react';

/** « Cartographie » (PROJECT_BASELINE § 5): the map of the static mock-up, limited to the user's scope. */
export default function Cartography({ zones, projects }: { zones: MapZone[]; projects: MapProject[] }) {
    const envelope = projects.reduce((t, p) => t + p.envelope, 0);
    return (
        <AppLayout breadcrumbs={[{ title: 'Cartographie', href: '/cartographie' }]}>
            <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
                <PageHead icon={MapIcon} title="Carte des projets" meta={`${projects.length} projet(s) de votre périmètre, ${moneyShort(envelope)} FCFA de financements`} />
                <ModuleTabs module="cartographie" />
                <div className="relative h-[calc(100vh-9.5rem)] min-h-[640px] overflow-hidden rounded-[5px] border border-[#d7dbd8] dark:border-white/10">
                    <ProjectMap projects={projects} zones={zones} />
                </div>
            </div>
        </AppLayout>
    );
}
