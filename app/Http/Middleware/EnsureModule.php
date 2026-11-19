<?php

namespace App\Http\Middleware;

use App\Support\Access;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureModule
{
    public function handle(Request $request, Closure $next, string $module, string $action): Response
    {
        $user = $request->user();
        // `L|C` = any of the rights: profiles with only « C » (tickets, material requests) may open the module page.
        abort_unless($user && collect(explode('|', $action))->contains(fn ($a) => Access::for($user)->allows($module, $a)), 403);

        return $next($request);
    }
}
