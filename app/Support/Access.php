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

    public function navigation(): array
    {
        $items = [[
            'key' => 'dashboard',
            'title' => 'Tableau de bord',
            'url' => '/dashboard',
            'planned' => false,
            'lot' => null,
            'number' => null,
        ]];

        $number = 0;
        foreach (config('dgf.modules') as $key => $module) {
            $number++;
            if (! $this->allows($key, 'L') && ! $this->allows($key, 'C')) {
                continue;
            }
            $items[] = [
                'key' => $key,
                'title' => $module['label'],
                'url' => $module['url'],
                'planned' => (bool) ($module['planned'] ?? false),
                'lot' => $module['lot'],
                'number' => $number,
            ];
        }

        if ($this->allows('indicateurs', 'L') || $this->allows('projets', 'L')) {
            $items[] = [
                'key' => 'alertes',
                'title' => 'Alertes',
                'url' => '/alertes',
                'planned' => false,
                'lot' => null,
                'number' => null,
            ];
        }

        return $items;
    }

    private function assignments()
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
