<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Models\User;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;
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
        $data = $request->validate(['email' => ['required', 'email'], 'context' => ['nullable', 'string']]);
        $user = User::query()->where('email', $data['email'])->where('is_demo', true)->where('status', 'active')->first();
        abort_unless($user, 404);
        $this->checkContext($user, $data['context'] ?? null);

        $this->closePreviousSession($request);
        Auth::login($user);
        $request->session()->regenerate();
        $this->openContext($request, $user, $data['context'] ?? null);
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
        $this->closePreviousSession($request);
        $request->authenticate();
        $context = $request->input('context');
        try {
            $this->checkContext($request->user(), $context);
        } catch (ValidationException $e) {
            Auth::guard('web')->logout();
            throw $e;
        }

        $request->session()->regenerate();

        $user = $request->user();
        $this->openContext($request, $user, $context);
        if ($user->requiresTwoFactor()) {
            return redirect()->route($user->two_factor_confirmed_at ? 'two-factor.challenge' : 'two-factor.setup');
        }

        return redirect()->intended(route('dashboard', absolute: false));
    }

    /** A session still open (another account) is closed before a new sign-in: the account chosen is the one opened. */
    private function closePreviousSession(Request $request): void
    {
        if (Auth::guard('web')->check()) {
            Audit::write('auth.logout', Auth::guard('web')->user(), null, ['reason' => 'changement de compte']);
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }
    }

    /** An account with several contexts switches between them; the context must be one the account holds. */
    public function switchContext(Request $request): RedirectResponse
    {
        $data = $request->validate(['context' => ['required', 'string']]);
        $this->checkContext($request->user(), $data['context']);
        $this->openContext($request, $request->user(), $data['context']);

        return redirect()->route('dashboard');
    }

    /** PROJECT_BASELINE § 2: the selected context never grants a right; an account without it is refused. */
    private function checkContext(User $user, ?string $context): void
    {
        if ($context === null || $context === '') {
            return;
        }
        if (! in_array($context, Access::for($user)->contexts(), true)) {
            $label = config("dgf.contexts.{$context}.label", $context);
            throw ValidationException::withMessages(['context' => "Ce compte n’est pas habilité pour le contexte « {$label} »."]);
        }
    }

    private function openContext(Request $request, User $user, ?string $context): void
    {
        $context = $context ?: (Access::for($user)->contexts()[0] ?? null);
        $context ? $request->session()->put('context', $context) : $request->session()->forget('context');
        Audit::write('auth.context', $user, null, ['context' => $context]);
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

    /**
     * Profile picker: the six profiles of the static mock-up in the order of a file's circuit (owner request of 01/12/2026),
     * then the donor and ministry hats; the administrator stays apart.
     */
    private const QUICK = ['ugp', 'chef_projet', 'acteur_depense', 'directeur', 'directeur_dseppp', 'dg', 'ptf', 'ministere', 'admin'];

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
                $name = trim(preg_replace('/\s*\([^)]*\)|\bficti(?:f|ve)\b/iu', '', $user->name) ?? $user->name);
                // « Responsable passation des marchés – UGP Santé de proximité »: the post on the first line, the unit next to the name
                [$post, $unit] = array_pad(explode(' – ', (string) $user->function, 2), 2, null);

                return [
                    'name' => $unit ? "{$name} · {$unit}" : $name,
                    'email' => $user->email,
                    'hat' => Access::for($user)->contexts()[0] ?? null,
                    'context' => Access::for($user)->context(),
                    // the person's function when known (« Responsable passation des marchés – UGP Santé de proximité »)
                    'role' => $post ?: config("dgf.roles.$role.name", 'Profil'),
                    'external' => in_array($role, config('dgf.external_roles'), true),
                    // technical supervisor: shown last and in grey on the login page (DT-28)
                    'technical' => $role === 'admin',
                ];
            })
            ->values()
            ->all();
    }
}
