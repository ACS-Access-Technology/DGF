<?php

namespace App\Http\Middleware;

use App\Models\Announcement;
use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');
        $user = $request->user();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'quote' => ['message' => trim($message), 'author' => trim($author)],
            'auth' => [
                'user' => $user,
            ],
            'moduleTabs' => config('dgf.module_tabs'),
            'navigation' => $user ? \App\Support\Access::for($user)->navigation() : [],
            'context' => $user ? \App\Support\Access::for($user)->context() : null,
            // other contexts the account holds, offered as a switch in the top bar
            'contexts' => $user ? collect(\App\Support\Access::for($user)->contexts())->mapWithKeys(fn ($c) => [$c => config("dgf.contexts.{$c}.label")])->all() : [],
            'activeContext' => $user ? \App\Support\Access::for($user)->activeContext() : null,
            'announcement' => Announcement::query()->where('active', true)->latest()->first(),
            'unreadNotifications' => $user ? $user->unreadNotifications()->count() : 0,
            'institution' => config('dgf.institution'),
            // One-shot messages set with back()->with(...), e.g. the GED share link (GED-11).
            'flash' => [
                'share_url' => fn () => $request->session()->get('share_url'),
                // result of a file import: created codes and refused lines
                'import' => fn () => $request->session()->get('import'),
                // confirmation of an action, e.g. the people a step reminder reached
                'success' => fn () => $request->session()->get('success'),
            ],
            // Environment marker shown outside production (ACS standard).
            'environment' => match (app()->environment()) {
                'production' => null,
                'preprod', 'staging' => 'PRÉPROD',
                'testing' => 'TEST',
                default => 'DEV',
            },
            // Open alerts of the user's scope, by severity (shown on hover of the counter).
            'alertCounts' => fn () => $user && \App\Support\Access::for($user)->allows('projets', 'L')
                ? \App\Models\Alert::query()->whereIn('status', ['nouvelle', 'prise_en_compte'])->whereNotNull('severity')
                    ->whereIn('project_id', \App\Support\Access::for($user)->projects()->select('id'))
                    ->selectRaw('severity, count(*) as n')->groupBy('severity')->pluck('n', 'severity')
                : [],
        ];
    }
}
