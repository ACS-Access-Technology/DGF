<?php

namespace App\Services;

use App\Models\Document;
use App\Models\DocumentVersion;
use App\Models\Project;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class Ged
{
    public static function scaffold(Project $project): void
    {
        foreach (config('dgf.document_categories') as $type) {
            Storage::disk('local')->makeDirectory('ged/'.self::folder($project, $type));
        }
    }

    public static function folder(Project $project, string $type): string
    {
        $start = $project->starts_on?->format('Y') ?? '0000';
        $end = $project->ends_on?->format('Y') ?? '0000';

        return "{$type}_{$project->code}_{$start}-{$end}";
    }

    public static function fileName(Project $project, string $type, string $version, ?string $date = null): string
    {
        $date = $date ?: '0000';

        return "{$type}_{$project->code}_{$date}-{$version}";
    }

    public static function store(Project $project, UploadedFile $file, User $user, array $meta, string $versionLabel): Document
    {
        $extension = strtolower($file->getClientOriginalExtension());
        if (! in_array($extension, config('dgf.allowed_mimes'), true)) {
            throw ValidationException::withMessages(['file' => 'Format de fichier non autorisé.']);
        }

        $category = $meta['category'];
        $folder = self::folder($project, $category);
        $date = now()->format('Y-m-d');
        $stored = self::fileName($project, $category, $versionLabel, $date).'.'.$extension;
        $path = $file->storeAs('ged/'.$folder, $stored, 'local');
        $absolute = Storage::disk('local')->path($path);

        $document = Document::query()->create([
            'project_id' => $project->id,
            'category' => $category,
            'title' => $meta['title'],
            'folder' => $folder,
            'confidentiality' => $meta['confidentiality'] ?? 'interne',
            'keywords' => $meta['keywords'] ?? null,
            'retention_years' => $meta['retention_years'] ?? null,
            'scan_status' => 'controle_simule',
            'is_demo' => (bool) ($meta['is_demo'] ?? false),
            'validated_at' => $versionLabel === 'VF' ? now() : null,
        ]);

        $document->versions()->create([
            'version_label' => $versionLabel,
            'original_name' => $file->getClientOriginalName(),
            'stored_name' => $stored,
            'path' => $path,
            'mime' => $file->getMimeType(),
            'size' => $file->getSize(),
            'hash' => hash_file('sha256', $absolute),
            'uploaded_by' => $user->id,
        ]);

        return $document;
    }

    public static function addVersion(Document $document, UploadedFile $file, User $user, string $versionLabel): DocumentVersion
    {
        $extension = strtolower($file->getClientOriginalExtension());
        $project = $document->project;
        $date = now()->format('Y-m-d');
        $stored = self::fileName($project, $document->category, $versionLabel, $date).'.'.$extension;
        $path = $file->storeAs('ged/'.$document->folder, $stored, 'local');
        $version = $document->versions()->create([
            'version_label' => $versionLabel,
            'original_name' => $file->getClientOriginalName(),
            'stored_name' => $stored,
            'path' => $path,
            'mime' => $file->getMimeType(),
            'size' => $file->getSize(),
            'hash' => hash_file('sha256', Storage::disk('local')->path($path)),
            'uploaded_by' => $user->id,
        ]);
        if ($versionLabel === 'VF') {
            $document->update(['validated_at' => now()]);
        }

        return $version;
    }

    public static function nextVersion(Document $document): string
    {
        $labels = $document->versions()->pluck('version_label');
        $numbers = $labels->map(function (string $label) {
            return str_starts_with($label, 'V') && $label !== 'VF' ? (int) substr($label, 1) : 0;
        });

        return 'V'.(($numbers->max() ?: 0) + 1);
    }

    public static function share(Document $document, int $days): string
    {
        $token = Str::random(40);
        $document->update([
            'share_token' => $token,
            'share_until' => now()->addDays($days),
        ]);

        return $token;
    }
}
