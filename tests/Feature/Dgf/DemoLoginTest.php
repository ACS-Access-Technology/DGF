<?php

namespace Tests\Feature\Dgf;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DemoLoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_passwordless_demo_login_is_closed_unless_explicitly_enabled(): void
    {
        config(['dgf.demo_login' => false]);
        $user = User::factory()->create(['is_demo' => true, 'status' => 'active']);

        $this->post('/connexion-directe', ['email' => $user->email])->assertNotFound();
        $this->assertGuest();
        $this->get('/login')->assertInertia(fn ($page) => $page->where('accounts', []));
    }

    public function test_passwordless_demo_login_works_when_enabled(): void
    {
        config(['dgf.demo_login' => true]);
        $user = User::factory()->create(['is_demo' => true, 'status' => 'active']);

        $this->post('/connexion-directe', ['email' => $user->email])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
    }
}
