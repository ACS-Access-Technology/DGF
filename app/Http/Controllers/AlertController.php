<?php

namespace App\Http\Controllers;

use App\Models\Alert;
use App\Models\AlertRule;
use App\Support\Access;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AlertController extends Controller
{
    public function index(Request $request): Response
    {
        $ids = Access::for($request->user())->projects()->pluck('id');

        return Inertia::render('alertes/index', [
            'alerts' => Alert::query()->with('project')->whereIn('project_id', $ids->all() ?: [0])->latest()->get(),
            'rules' => AlertRule::query()->orderBy('code')->get(),
            'canConfigure' => Access::for($request->user())->allows('administration', 'M'),
        ]);
    }

    public function update(Request $request, Alert $alert): RedirectResponse
    {
        abort_unless(Access::for($request->user())->projects()->whereKey($alert->project_id)->exists(), 404);
        $alert->update($request->validate([
            'status' => ['required', 'in:nouvelle,prise_en_compte,traitee'],
        ]));

        return back();
    }

    public function rule(Request $request, AlertRule $alertRule): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('administration', 'M'), 403);
        $alertRule->update($request->validate([
            'lead_days' => ['required', 'integer', 'min:0'],
            'threshold' => ['nullable', 'numeric'],
            'channel' => ['required', 'string'],
            'active' => ['boolean'],
        ]));

        return back();
    }
}
