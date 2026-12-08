<?php

namespace App\Http\Controllers;

use App\Support\Totp;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TwoFactorController extends Controller
{
    public function setup(Request $request): Response
    {
        $user = $request->user();
        if (! $user->two_factor_secret) {
            $user->update(['two_factor_secret' => Totp::secret()]);
        }

        return Inertia::render('auth/two-factor-setup', [
            'secret' => $user->two_factor_secret,
            'otpauth' => 'otpauth://totp/DGF:'.$user->email.'?secret='.$user->two_factor_secret.'&issuer=DGF',
        ]);
    }

    public function confirm(Request $request): RedirectResponse
    {
        $data = $request->validate(['code' => ['required', 'string']]);
        if (! Totp::verify($request->user()->two_factor_secret, $data['code'])) {
            return back()->withErrors(['code' => 'Code d’authentification invalide.']);
        }
        $request->user()->update(['two_factor_confirmed_at' => now()]);
        $request->session()->put('two_factor_passed', true);

        return redirect()->route('dashboard');
    }

    public function challenge(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('auth/two-factor-challenge', [
            'demoCode' => $user->is_demo && (config('app.debug') || config('dgf.demo_2fa_hint')) ? Totp::current($user->two_factor_secret) : null,
        ]);
    }

    public function verify(Request $request): RedirectResponse
    {
        $data = $request->validate(['code' => ['required', 'string']]);
        if (! Totp::verify($request->user()->two_factor_secret, $data['code'])) {
            return back()->withErrors(['code' => 'Code d’authentification invalide.']);
        }
        $request->session()->put('two_factor_passed', true);

        return redirect()->intended(route('dashboard'));
    }
}
