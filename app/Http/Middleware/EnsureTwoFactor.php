<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureTwoFactor
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user || ! $user->requiresTwoFactor()) {
            return $next($request);
        }

        if (! $user->two_factor_confirmed_at) {
            if ($request->routeIs('two-factor.setup', 'two-factor.confirm', 'logout')) {
                return $next($request);
            }

            return redirect()->route('two-factor.setup');
        }

        if (! $request->session()->get('two_factor_passed')) {
            if ($request->routeIs('two-factor.challenge', 'two-factor.verify', 'logout')) {
                return $next($request);
            }

            return redirect()->route('two-factor.challenge');
        }

        return $next($request);
    }
}
