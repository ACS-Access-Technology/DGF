<?php

namespace App\Http\Controllers;

use App\Models\Document;
use App\Models\DocumentVersion;
use App\Models\Project;
use App\Services\Ged;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DocumentController extends Controller
{
    public function index(Request $request): Response
    {
        $projects = Access::for($request->user())->projects()->pluck('id');
        // Documents in the user's scope; the classification-plan counts below use the same scope.
        $scoped = fn () => Document::query()->where(function ($query) use ($projects, $request) {
            $query->whereIn('project_id', $projects);
            if (Access::for($request->user())->seesAllProjects()) {
                $query->orWhereNull('project_id');
            }
        });
        $documents = $scoped()
            ->with(['project', 'versions'])
            ->when($request->query('q'), function ($query, $q) {
                $query->where(fn ($inner) => $inner->where('title', 'like', "%{$q}%")->orWhere('keywords', 'like', "%{$q}%")->orWhere('category', 'like', "%{$q}%"));
            })
            ->when($request->query('category'), fn ($query, $category) => $query->where('category', $category))
            ->when($request->query('project_id'), fn ($query, $id) => $query->where('project_id', $id))
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('documents/index', [
            'documents' => $documents,
            'filters' => $request->only(['q', 'category', 'project_id']),
            'categories' => config('dgf.document_categories'),
            'projects' => Access::for($request->user())->projects()->orderBy('code')->get(['id', 'code', 'title']),
            'canCreate' => Access::for($request->user())->allows('ged', 'C'),
            'canUpdate' => Access::for($request->user())->allows('ged', 'M'),
            'canDelete' => Access::for($request->user())->allows('ged', 'S'),
            'stats' => [
                'total' => $scoped()->count(),
                'validated' => $scoped()->whereNotNull('validated_at')->count(),
                'archived' => $scoped()->where('archive_state', '!=', 'courant')->count(),
                'shared' => $scoped()->whereNotNull('share_token')->where('share_until', '>=', now())->count(),
                'byCategory' => $scoped()->selectRaw('category, count(*) as n')->groupBy('category')->pluck('n', 'category'),
                'byProject' => $scoped()->selectRaw('project_id, count(*) as n')->groupBy('project_id')->pluck('n', 'project_id'),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('ged', 'C'), 403);
        $data = $request->validate([
            'project_id' => ['required', 'exists:projects,id'],
            'category' => ['required', 'string'],
            'title' => ['required', 'string'],
            'confidentiality' => ['nullable', 'string'],
            'keywords' => ['nullable', 'string'],
            'retention_years' => ['nullable', 'integer'],
            'version_label' => ['nullable', 'string'],
            'files' => ['required', 'array'],
            'files.*' => ['file', 'max:'.config('dgf.max_upload_kb')],
        ]);
        $project = $this->project($request, (int) $data['project_id']);
        foreach ($request->file('files') as $index => $file) {
            Ged::store($project, $file, $request->user(), $data, $data['version_label'] ?? ($index === 0 ? 'V1' : 'V'.($index + 1)));
        }
        Audit::write('document.create', $project, null, ['title' => $data['title']]);

        return back();
    }

    public function show(Request $request, Document $document): Response
    {
        $this->authorizeDocument($request, $document);
        $document->load(['project', 'versions']);

        return Inertia::render('documents/show', [
            'document' => $document,
            'canUpdate' => Access::for($request->user())->allows('ged', 'M'),
            'canRestore' => Access::for($request->user())->allows('ged', 'S'),
            'categories' => config('dgf.document_categories'),
            'previewable' => $this->previewable($document->versions()->latest()->first()),
        ]);
    }

    /** Edits the document's details; the file itself changes only through a new version, the old ones are kept. */
    public function update(Request $request, Document $document): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('ged', 'M'), 403);
        $this->authorizeDocument($request, $document);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category' => ['required', 'in:'.implode(',', config('dgf.document_categories'))],
            'keywords' => ['nullable', 'string', 'max:500'],
            'confidentiality' => ['nullable', 'string', 'max:40'],
        ]);
        $before = $document->only(array_keys($data));
        $document->update($data);
        Audit::write('document.update', $document, $before, $data);

        return back();
    }

    public function version(Request $request, Document $document): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('ged', 'M'), 403);
        $this->authorizeDocument($request, $document);
        $request->validate([
            'file' => ['required', 'file', 'max:'.config('dgf.max_upload_kb')],
            'version_label' => ['required', 'string'],
        ]);
        Ged::addVersion($document, $request->file('file'), $request->user(), $request->string('version_label'));
        Audit::write('document.version', $document, null, ['version' => $request->input('version_label')]);

        return back();
    }

    public function share(Request $request, Document $document): RedirectResponse
    {
        $this->authorizeDocument($request, $document);
        abort_unless(Access::for($request->user())->allows('ged', 'M') || Access::for($request->user())->allows('ged', 'L'), 403);
        $days = (int) $request->validate(['days' => ['required', 'integer', 'min:1', 'max:90']])['days'];
        $token = Ged::share($document, $days);

        return back()->with('share_url', url('/documents/partage/'.$token));
    }

    public function shared(Request $request, string $token): Response
    {
        $document = Document::query()->where('share_token', $token)->where('share_until', '>=', now())->firstOrFail();
        $this->authorizeDocument($request, $document);
        $document->load('versions');

        return Inertia::render('documents/show', [
            'document' => $document,
            'canUpdate' => false,
            'canRestore' => false,
            'previewable' => $this->previewable($document->versions()->latest()->first()),
        ]);
    }

    public function file(Request $request, DocumentVersion $version): StreamedResponse
    {
        $this->authorizeDocument($request, $version->document);
        abort_unless(Storage::disk('local')->exists($version->path), 404);

        return Storage::disk('local')->response($version->path, $version->stored_name, [
            'Content-Disposition' => $this->previewable($version) ? 'inline' : 'attachment',
        ]);
    }

    public function destroy(Request $request, Document $document): RedirectResponse
    {
        $this->authorizeDocument($request, $document);
        abort_unless(Access::for($request->user())->allows('ged', 'S'), 403);
        $document->delete();
        Audit::write('document.delete', $document);

        return redirect()->route('documents.index')->with('status', 'Document supprimé.');
    }

    public function restore(Request $request, int $document): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('ged', 'S'), 403);
        $model = Document::onlyTrashed()->findOrFail($document);
        $this->authorizeDocument($request, $model);
        $model->restore();
        Audit::write('document.restore', $model);

        return back();
    }

    public function archive(Request $request, Document $document): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('ged', 'M'), 403);
        $this->authorizeDocument($request, $document);
        $state = $request->validate(['archive_state' => ['required', 'in:courant,intermediaire,definitive']])['archive_state'];
        $document->update(['archive_state' => $state]);

        return back();
    }

    private function project(Request $request, int $id): Project
    {
        $project = Access::for($request->user())->projects()->whereKey($id)->first();
        abort_unless($project, 404);

        return $project;
    }

    private function authorizeDocument(Request $request, Document $document): void
    {
        if (! $document->project_id) {
            abort_unless(Access::for($request->user())->seesAllProjects(), 404);

            return;
        }
        abort_unless(Access::for($request->user())->projects()->whereKey($document->project_id)->exists(), 404);
    }

    private function previewable(?DocumentVersion $version): bool
    {
        if (! $version) {
            return false;
        }

        return str_contains((string) $version->mime, 'pdf')
            || str_contains((string) $version->mime, 'image')
            || str_ends_with(strtolower($version->stored_name), '.txt')
            || str_ends_with(strtolower($version->stored_name), '.md');
    }
}
