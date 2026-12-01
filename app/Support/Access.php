<?php

namespace App\Support;

use App\Models\Project;
use App\Models\RoleAssignment;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class Access
{
    public function __construct(public User $user) {}

    public static function for(User $user): self
    {
        return new self($user);
    }

    public function allows(string $module, string $action): bool
    {
        foreach ($this->roleCodes() as $code) {
            $rights = config("dgf.matrix.$code.$module", '');
            if (str_contains($rights, $action)) {
                return true;
            }
        }

        return false;
    }

    public function roleCodes(): array
    {
        return $this->assignments()->pluck('role_code')->unique()->values()->all();
    }

    public function hasRole(string $code): bool
    {
        return in_array($code, $this->roleCodes(), true);
    }

    /** True when every role of the user is an external contributor profile (CDC v2 § 4.3). */
    public function isExternal(): bool
    {
        $codes = $this->roleCodes();

        return $codes !== [] && array_diff($codes, config('dgf.external_roles')) === [];
    }

    public function requiresTwoFactor(): bool
    {
        return $this->assignments()->contains(function (RoleAssignment $assignment) {
            return (bool) config("dgf.roles.{$assignment->role_code}.two_factor");
        });
    }

    public function seesAllProjects(): bool
    {
        return $this->assignments()->contains(function (RoleAssignment $assignment) {
            return $assignment->scope_type === 'global'
                && in_array($assignment->role_code, config('dgf.global_roles'), true);
        });
    }

    public function projects(): Builder
    {
        $query = Project::query();
        if ($this->seesAllProjects()) {
            return $query;
        }

        $assignments = $this->assignments();
        $projectIds = $assignments->where('scope_type', 'project')->pluck('scope_id')->filter()->all();
        $donorIds = $assignments->where('scope_type', 'donor')->pluck('scope_id')->filter()->all();
        $sectorIds = $assignments->where('scope_type', 'sector')->pluck('scope_id')->filter()->all();
        $ministryIds = $assignments->where('scope_type', 'ministry')->pluck('scope_id')->filter()->all();

        return $query->where(function (Builder $builder) use ($projectIds, $donorIds, $sectorIds, $ministryIds) {
            $builder->whereRaw('0 = 1');
            if ($projectIds) {
                $builder->orWhereIn('id', $projectIds);
            }
            if ($sectorIds) {
                $builder->orWhereIn('sector_id', $sectorIds);
            }
            if ($ministryIds) {
                $builder->orWhereIn('ministry_id', $ministryIds);
            }
            if ($donorIds) {
                $builder->orWhereHas('agreements', fn (Builder $agreements) => $agreements->whereIn('donor_id', $donorIds));
            }
        });
    }

    /** Top-bar context badge: the profile family and the scope it is locked to (« UGP – Pistes rurales du Nord »). */
    public function context(): ?string
    {
        $assignments = $this->assignments();
        $assignment = $assignments->first();
        if (! $assignment) {
            return null;
        }
        $same = $assignments->where('role_code', $assignment->role_code)->count();
        $scope = $same > 1 && $assignment->scope_type === 'project' ? "{$same} projets" : match ($assignment->scope_type) {
            'project' => Project::query()->whereKey($assignment->scope_id)->value('title'),
            'donor', 'sector', 'ministry' => \App\Models\ReferentialItem::query()->whereKey($assignment->scope_id)->value('label'),
            default => 'Vue portefeuille',
        };
        $family = match ($assignment->role_code) {
            'ugp' => 'UGP',
            'ptf' => 'PTF',
            'ministere' => 'Ministère technique',
            'dgmp' => 'DGMP',
            'acteur_depense' => 'Contrôleur financier',
            'prestataire' => 'Prestataire',
            'admin' => 'Administration',
            'dg' => 'DGF',
            default => 'DSEPPP',
        };

        return $scope ? "{$family} – {$scope}" : $family;
    }

    /** Menu groups of config('dgf.menu'), keeping only the entries the user may open (read right on the entry's module). */
    public function navigation(): array
    {
        return collect(config('dgf.menu'))
            ->map(fn ($group) => [
                'group' => $group['group'],
                'key' => $group['key'] ?? null,
                'collapsible' => (bool) ($group['collapsible'] ?? false),
                'items' => collect($group['items'])
                    ->filter(fn ($item) => ($item['right'] === null || $this->allows($item['right'], 'L')) && ! $this->profileIn($item['hide'] ?? []))
                    ->map(fn ($item) => [
                        'key' => $item['key'],
                        'title' => $this->forProfile($item['as'] ?? []) ?? $item['label'],
                        'url' => $this->entryUrl($item),
                        'match' => $item['match'] ?? [$item['url']],
                    ])
                    ->values()->all(),
            ])
            ->filter(fn ($group) => $group['items'] !== [])
            ->values()->all();
    }

    /** The account is only one of these roles (an internal profile holding another role keeps the common menu). */
    private function profileIn(array $roles): bool
    {
        $codes = $this->roleCodes();

        return $codes !== [] && array_diff($codes, $roles) === [];
    }

    /** Value of a per-role menu override (`as`, `to`) for a single-role account. */
    private function forProfile(array $values): ?string
    {
        $codes = $this->roleCodes();

        return count($codes) === 1 ? ($values[$codes[0]] ?? null) : null;
    }

    /** Entry URL: the role override, or the single project of the account (mock-up « Mon projet »). */
    private function entryUrl(array $item): string
    {
        if ($this->profileIn($item['own_project'] ?? []) && ($ids = $this->projects()->pluck('projects.id'))->count() === 1) {
            return "{$item['url']}/{$ids->first()}";
        }

        return $this->forProfile($item['to'] ?? []) ?? $item['url'];
    }

    /** Contexts of the login selector this account holds at least one active assignment for (PROJECT_BASELINE § 2). */
    public function contexts(): array
    {
        $roles = $this->allAssignments()->pluck('role_code')->unique()->all();

        return collect(config('dgf.contexts'))->filter(fn ($c) => array_intersect($c['roles'], $roles) !== [])->keys()->values()->all();
    }

    /** The context active for the signed-in user (session), when the account holds it. */
    public function activeContext(): ?string
    {
        if (auth()->id() !== $this->user->id || ! app()->bound('session') || ! session()->has('context')) {
            return null;
        }
        $context = session('context');

        return in_array($context, $this->contexts(), true) ? $context : null;
    }

    /** Active assignments, narrowed to the roles of the selected context: a context selects among the account's rights, never adds one. */
    private function assignments()
    {
        $all = $this->allAssignments();
        $context = $this->activeContext();

        return $context ? $all->whereIn('role_code', config("dgf.contexts.{$context}.roles"))->values() : $all;
    }

    private function allAssignments()
    {
        return $this->user->assignments()
            ->where(function ($query) {
                $query->whereNull('starts_on')->orWhere('starts_on', '<=', now()->toDateString());
            })
            ->where(function ($query) {
                $query->whereNull('ends_on')->orWhere('ends_on', '>=', now()->toDateString());
            })
            ->get();
    }
}
