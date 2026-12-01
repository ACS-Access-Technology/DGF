<?php

use App\Http\Middleware\EnsureTwoFactor;
use App\Http\Middleware\EnsureModule;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RefreshAlerts;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->alias([
            'module' => EnsureModule::class,
            'twofactor' => EnsureTwoFactor::class,
        ]);
        // Behind a tunnel or a host proxy (ngrok, Render), trust it only when TRUSTED_PROXIES says so (e.g. "*"),
        // so HTTPS links are generated for HTTPS visitors; unset = no proxy trusted.
        if (env('TRUSTED_PROXIES')) {
            $middleware->trustProxies(at: env('TRUSTED_PROXIES'));
        }
        $middleware->web(append: [
            RefreshAlerts::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // Expired CSRF token (page left open beyond the 30-minute session): return to the form with a message
        // instead of Laravel's bare "419 Page expired" modal.
        $exceptions->respond(function (\Symfony\Component\HttpFoundation\Response $response) {
            if ($response->getStatusCode() === 419) {
                return back()->with('status', 'La session avait expiré. Veuillez réessayer.');
            }

            return $response;
        });
    })->create();
