<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TestEnvironmentTest extends TestCase
{
    use RefreshDatabase;

    public function test_seed_command_fills_an_empty_database_only_once(): void
    {
        $this->artisan('dgf:seed-demo')->assertSuccessful();
        $count = User::query()->count();
        $this->assertGreaterThan(0, $count);

        $this->artisan('dgf:seed-demo')->assertSuccessful();
        $this->assertSame($count, User::query()->count());
    }

    public function test_two_factor_hint_is_shown_to_fictitious_accounts_only_when_enabled(): void
    {
        $this->artisan('dgf:seed-demo');
        $user = User::query()->where('email', 'dg@dgf.demo')->firstOrFail();
        config(['app.debug' => false]);

        config(['dgf.demo_2fa_hint' => false]);
        $this->actingAs($user)->get(route('two-factor.challenge'))
            ->assertInertia(fn (Assert $page) => $page->where('demoCode', null));

        config(['dgf.demo_2fa_hint' => true]);
        $this->actingAs($user)->get(route('two-factor.challenge'))
            ->assertInertia(fn (Assert $page) => $page->whereType('demoCode', 'string'));
    }
}
