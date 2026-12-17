<?php

namespace App\Console\Commands;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Console\Command;

/**
 * Seeds the test environment once: the full seeder only runs on an empty database,
 * because DgfSeeder is not idempotent and the container restarts often on Render.
 */
class SeedDemoIfEmpty extends Command
{
    protected $signature = 'dgf:seed-demo';

    protected $description = 'Peuple la base de recette si elle ne contient encore aucun utilisateur.';

    public function handle(): int
    {
        if (User::query()->exists()) {
            $this->info('Base déjà peuplée : aucune donnée ajoutée.');

            return self::SUCCESS;
        }

        $this->call('db:seed', ['--class' => DatabaseSeeder::class, '--force' => true]);

        return self::SUCCESS;
    }
}
