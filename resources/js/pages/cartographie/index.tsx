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
            <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 px-4 py-5 md:px-6 md:py-6">
                <PageHead icon={MapIcon} title="Carte des projets" meta={`${projects.length} projet(s) de votre périmètre, ${moneyShort(envelope)} FCFA de financements`} />
                <ModuleTabs module="cartographie" />
                <ProjectMap projects={projects} zones={zones} />
            </div>
        </AppLayout>
    );
}
