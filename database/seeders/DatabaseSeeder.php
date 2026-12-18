<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([DgfSeeder::class, ParameterSeeder::class, DemoPortfolioSeeder::class, DemoP2Seeder::class, DemoMailroomSeeder::class, DemoScopeSeeder::class, DemoSpecificationsSeeder::class, DemoStartSeeder::class, DemoBaselineSeeder::class, DemoStepsSeeder::class, DemoRealismSeeder::class, DemoLabelsSeeder::class, DemoDonorsSeeder::class, DemoYearsSeeder::class]);
    }
}
