<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Support\Access;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PlatformController extends Controller
{
    public function comment(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'commentable_type' => ['required', 'in:project,correspondence'],
            'commentable_id' => ['required', 'integer'],
            'body' => ['required', 'string'],
        ]);
        if ($data['commentable_type'] === 'project') {
            $model = Project::query()->findOrFail($data['commentable_id']);
            abort_unless(Access::for($request->user())->projects()->whereKey($model->id)->exists(), 404);
        } else {
            $model = \App\Models\Correspondence::query()->findOrFail($data['commentable_id']);
            abort_unless(\App\Services\Mailroom::visible($request->user())->whereKey($model->id)->exists(), 404);
        }
        $model->comments()->create([
            'user_id' => $request->user()->id,
            'body' => $data['body'],
        ]);

        return back();
    }

    public function notifications(Request $request): Response
    {
        return Inertia::render('notifications', [
            'items' => $request->user()->notifications()->latest()->limit(30)->get(),
        ]);
    }

    public function readNotification(Request $request, string $id): RedirectResponse
    {
        $request->user()->notifications()->whereKey($id)->firstOrFail()->markAsRead();

        return back();
    }
}
