<?php

namespace App\Http\Middleware;

use App\Services\Alerts;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The alerts are stored rows that every dashboard figure reads (states, counters, badges, cartography). They must
 * describe the records as they are now, not as they were at the last daily command: recompute them on the first read
 * that follows a change, and reuse the result otherwise.
 */
class RefreshAlerts
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user() && $request->isMethodCacheable()) {
            Alerts::ensureFresh();
        }

        return $next($request);
    }
}
