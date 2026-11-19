<?php

namespace App\Http\Controllers;

use App\Models\Correspondence;
use App\Models\Document;
use App\Models\Project;
use App\Support\Access;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PlatformController extends Controller
{
    public function planned(Request $request, string $module): Response
    {
        $definition = config("dgf.modules.$module");
        abort_unless($definition && ($definition['planned'] ?? false), 404);
        $access = Access::for($request->user());
        abort_unless($access->allows($module, 'L') || $access->allows($module, 'C'), 403);

        return Inertia::render('planifie', [
            'module' => [
                'key' => $module,
                'label' => $definition['label'],
                'lot' => $definition['lot'],
            ],
        ]);
    }

    public function search(Request $request): Response
    {
        $q = (string) $request->query('q', '');
        $projects = Access::for($request->user())->projects()
            ->when($q, fn ($query) => $query->where('title', 'like', "%{$q}%")->orWhere('code', 'like', "%{$q}%"))
            ->limit(10)->get(['id', 'code', 'title']);
        $documents = Document::query()
            ->whereIn('project_id', Access::for($request->user())->projects()->pluck('id')->all() ?: [0])
            ->when($q, fn ($query) => $query->where('title', 'like', "%{$q}%"))
            ->limit(10)->get(['id', 'title']);

        return Inertia::render('recherche', [
            'q' => $q,
            'projects' => $projects,
            'documents' => $documents,
        ]);
    }

    public function comment(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'commentable_type' => ['required', 'in:project,correspondence'],
            'commentable_id' => ['required', 'integer'],
            'body' => ['required', 'string'],
        ]);
        $model = $data['commentable_type'] === 'project'
            ? Project::query()->findOrFail($data['commentable_id'])
            : Correspondence::query()->findOrFail($data['commentable_id']);
        if ($model instanceof Project) {
            abort_unless(Access::for($request->user())->projects()->whereKey($model->id)->exists(), 404);
        } else {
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
