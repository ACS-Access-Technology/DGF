<?php

namespace App\Providers;

use App\Models\Alert;
use App\Models\JobRun;
use App\Services\Alerts;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Password::defaults(fn () => Password::min(12)->mixedCase()->numbers()->symbols());

        // Any business record can open or close an alert: mark the engine for a lazy recomputation (Alerts::ensureFresh).
        // The engine's own writes (alerts, job runs) are ignored so a refresh never re-arms itself.
        foreach (['eloquent.saved: *', 'eloquent.deleted: *'] as $event) {
            Event::listen($event, function (string $name, array $payload): void {
                $model = $payload[0] ?? null;
                if ($model instanceof Model && ! $model instanceof Alert && ! $model instanceof JobRun) {
                    Alerts::markStale();
                }
            });
        }

        // Behind a TLS proxy (Render, local tunnel), trust it so generated URLs keep https. Unset = no proxy trusted.
        if ($proxies = config('app.trusted_proxies')) {
            TrustProxies::at($proxies === '*' ? '*' : explode(',', $proxies));
            // Some tunnels terminate TLS but send X-Forwarded-For without X-Forwarded-Proto: a proxied request is https.
            $request = request();
            if ($request->headers->has('X-Forwarded-For') && ! $request->headers->has('X-Forwarded-Proto')) {
                URL::forceScheme('https');
            }
        }
    }
}
