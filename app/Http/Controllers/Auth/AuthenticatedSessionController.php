<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Models\User;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Inertia\Response;

class AuthenticatedSessionController extends Controller
{
    /**
     * Show the login page.
     */
    public function create(Request $request): Response
    {
        return Inertia::render('auth/login', [
            'canResetPassword' => Route::has('password.request'),
            'status' => $request->session()->get('status'),
            'accounts' => config('dgf.demo_login') ? $this->accounts() : [],
        ]);
    }

    public function enter(Request $request): RedirectResponse
    {
        // Passwordless entry skips 2FA: never reachable unless explicitly enabled for a demo environment.
        abort_unless(config('dgf.demo_login'), 404);
        $data = $request->validate(['email' => ['required', 'email']]);
        $user = User::query()->where('email', $data['email'])->where('is_demo', true)->where('status', 'active')->first();
        abort_unless($user, 404);

        Auth::login($user);
        $request->session()->regenerate();
        Audit::write('auth.login', $user, null, ['via' => 'acces_rapide']);
        Audit::write('auth.login', $user, null, ['via' => 'acces_rapide']);
        if ($user->requiresTwoFactor()) {
            $request->session()->put('two_factor_passed', true);
        }

        return redirect()->route('dashboard');
    }

    /**
     * Handle an incoming authentication request.
     */
    public function store(LoginRequest $request): RedirectResponse
    {
        $request->authenticate();

        $request->session()->regenerate();

        $user = $request->user();
        if ($user->requiresTwoFactor()) {
            return redirect()->route($user->two_factor_confirmed_at ? 'two-factor.challenge' : 'two-factor.setup');
        }

        return redirect()->intended(route('dashboard', absolute: false));
    }

    /**
     * Destroy an authenticated session.
     */
    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }

    /** Quick-access cards: the DSEPPP follow-up profiles only (owner decision of 25/11/2026). */
    private const QUICK = ['admin', 'dg', 'directeur', 'sous_directeur', 'chef_projet', 'suivi_evaluation'];

    private function accounts(): array
    {
        $order = array_flip(self::QUICK);

        return User::query()
            ->where('is_demo', true)
            ->where('status', 'active')
            ->with('assignments')
            ->get()
            ->filter(fn (User $user) => isset($order[$user->assignments->first()?->role_code]))
            ->sortBy(fn (User $user) => $order[$user->assignments->first()?->role_code])
            ->map(function (User $user) {
                $role = $user->assignments->first()?->role_code;

                return [
                    'name' => trim(preg_replace('/\s*\([^)]*\)|\bficti(?:f|ve)\b/iu', '', $user->name) ?? $user->name),
                    'email' => $user->email,
                    'role' => config("dgf.roles.$role.name", 'Profil'),
                ];
            })
            ->values()
            ->all();
    }
}
