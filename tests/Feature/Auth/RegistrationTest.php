<?php

namespace Tests\Feature\Auth;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_screen_is_not_public()
    {
        $this->get('/register')->assertNotFound();
    }

    public function test_new_users_cannot_self_register()
    {
        $this->post('/register', [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'password' => 'Nouveau-Mot-12!',
            'password_confirmation' => 'Nouveau-Mot-12!',
        ])->assertNotFound();

        $this->assertGuest();
    }
}
