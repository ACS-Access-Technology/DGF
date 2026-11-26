<?php

namespace Database\Seeders;

use App\Models\Parameter;
use Illuminate\Database\Seeder;

/** Parameters [P] of the DSEPPP specifications with their proposed values. Idempotent: existing values are kept. */
class ParameterSeeder extends Seeder
{
    public function run(): void
    {
        Parameter::seedDefaults();
    }
}
