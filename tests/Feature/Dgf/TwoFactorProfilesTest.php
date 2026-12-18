<?php

namespace Tests\Feature\Dgf;

use App\Models\User;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** § 4.1 and § 6.7: 2FA is mandatory for administration and validation profiles, DGMP and PTF included. */
class TwoFactorProfilesTest extends TestCase
{
    use RefreshDatabase;

    public function test_validation_profiles_including_dgmp_and_ptf_require_two_factor(): void
    {
        $this->seed(DatabaseSeeder::class);
        $user = fn (string $email) => User::query()->where('email', $email)->firstOrFail();

        foreach (['admin@dgf.demo', 'dg@dgf.demo', 'directeur@dgf.demo', 'dgmp@dgf.demo', 'ptf@dgf.demo'] as $email) {
            $this->assertTrue(Access::for($user($email))->requiresTwoFactor(), $email);
        }
        $this->assertFalse(Access::for($user('chef.projet@dgf.demo'))->requiresTwoFactor());
        $this->assertNotNull($user('dgmp@dgf.demo')->two_factor_confirmed_at);
    }
}
