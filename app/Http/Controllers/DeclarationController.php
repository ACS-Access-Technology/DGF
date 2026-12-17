<?php

namespace App\Http\Controllers;

use App\Models\Declaration;
use App\Models\Project;
use App\Models\User;
use App\Notifications\DgfNotice;
use App\Services\Ged;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Declarations stay on the shared project. Submission is not validation. */
class DeclarationController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($this->canDeclare($access), 403);
        $data = $request->validate([
            'project_id' => ['required', 'integer'],
            'type' => ['required', Rule::in(array_keys(config('dgf.declaration_types')))],
            'title' => ['required', 'string', 'max:255'],
            'period' => ['nullable', 'date_format:Y-m'],
            'body' => ['nullable', 'string', 'max:5000'],
            'status' => ['required', Rule::in(['brouillon', 'soumise'])],
            'file' => ['nullable', 'file', 'max:20480'],
        ]);
        $project = $access->projects()->whereKey($data['project_id'])->firstOrFail();
        if ($data['status'] === 'soumise' && ! $request->hasFile('file')) {
            throw \Illuminate\Validation\ValidationException::withMessages(['file' => 'Une pièce est obligatoire pour soumettre la déclaration.']);
        }
        $document = $request->hasFile('file')
            ? Ged::store($project, $request->file('file'), $request->user(), ['category' => 'Documents_projets', 'title' => 'Déclaration – '.$data['title']], 'V1')
            : null;
        $row = Declaration::query()->create([
            'project_id' => $project->id,
            'type' => $data['type'],
            'title' => $data['title'],
            'period' => $data['period'] ?? null,
            'body' => $data['body'] ?? null,
            'status' => $data['status'],
            'document_id' => $document?->id,
            'declared_by' => $request->user()->id,
            'submitted_at' => $data['status'] === 'soumise' ? now() : null,
            'is_demo' => (bool) $project->is_demo,
        ]);
        Audit::write('declaration.store', $row, null, ['status' => $data['status'], 'document_id' => $document?->id]);
        if ($data['status'] === 'soumise') {
            $this->tellReviewers($project, $row);
        }

        return back()->with('status', $data['status'] === 'soumise' ? 'Déclaration soumise.' : 'Brouillon enregistré.');
    }

    public function transition(Request $request, Declaration $declaration): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($access->projects()->whereKey($declaration->project_id)->exists(), 403);
        $data = $request->validate([
            'status' => ['required', Rule::in(['soumise', 'en_verification', 'complement', 'a_corriger', 'validee', 'rejetee'])],
            'comment' => ['nullable', 'string', 'max:2000'],
            'file' => ['required', 'file', 'max:20480'],
        ]);
        $author = $declaration->declared_by === $request->user()->id;
        $reviewer = ! $access->isExternal() && $access->allows('projets', 'M') && ! ($access->hasRole('ugp') && count($access->roleCodes()) === 1);
        $allowed = $author
            ? ['a_corriger' => ['soumise'], 'complement' => ['soumise']]
            : ($reviewer ? ['soumise' => ['en_verification', 'complement', 'a_corriger', 'validee', 'rejetee'], 'en_verification' => ['complement', 'a_corriger', 'validee', 'rejetee']] : []);
        abort_unless(in_array($data['status'], $allowed[$declaration->status] ?? [], true), 422);
        $project = Project::query()->findOrFail($declaration->project_id);
        $document = Ged::store($project, $request->file('file'), $request->user(), ['category' => 'Documents_projets', 'title' => 'Déclaration – '.$data['status'].' – '.$declaration->title], 'V1');
        $before = $declaration->only(['status', 'document_id']);
        $declaration->update([
            'status' => $data['status'],
            'comment' => $data['comment'] ?? $declaration->comment,
            'document_id' => $document->id,
            'submitted_at' => $data['status'] === 'soumise' ? now() : $declaration->submitted_at,
            'reviewed_by' => $reviewer ? $request->user()->id : $declaration->reviewed_by,
            'reviewed_at' => $reviewer ? now() : $declaration->reviewed_at,
        ]);
        Audit::write('declaration.transition', $declaration, $before, ['status' => $data['status'], 'document_id' => $document->id]);

        return back();
    }

    private function canDeclare(Access $access): bool
    {
        return $access->hasRole('ugp') || $access->hasRole('ministere') || $access->hasRole('ptf') || (! $access->isExternal() && $access->allows('projets', 'M'));
    }

    private function tellReviewers(Project $project, Declaration $row): void
    {
        User::query()->where('status', 'active')->whereHas('assignments', fn ($q) => $q->where('scope_type', 'global')->whereIn('role_code', ['directeur', 'directeur_dseppp', 'sous_directeur', 'suivi_evaluation']))
            ->get()->each(fn ($user) => $user->notify(new DgfNotice('Déclaration reçue', "{$project->code} · {$row->title}", "/reporting")));
    }
}
