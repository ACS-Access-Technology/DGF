<?php

namespace App\Models;

use App\Support\Access;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Hash;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'function',
        'email',
        'password',
        'status',
        'is_demo',
        'two_factor_secret',
        'two_factor_confirmed_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'two_factor_secret',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'two_factor_secret' => 'encrypted',
            'is_demo' => 'boolean',
        ];
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(RoleAssignment::class);
    }

    public function passwordHistories(): HasMany
    {
        return $this->hasMany(PasswordHistory::class);
    }

    public function requiresTwoFactor(): bool
    {
        return Access::for($this)->requiresTwoFactor();
    }

    public function passwordWasUsed(string $plain): bool
    {
        if (Hash::check($plain, $this->password)) {
            return true;
        }

        return $this->passwordHistories()->latest()->take(3)->get()
            ->contains(fn (PasswordHistory $history) => Hash::check($plain, $history->password));
    }

    public function rememberPassword(): void
    {
        $this->passwordHistories()->create(['password' => $this->password]);
    }
}
