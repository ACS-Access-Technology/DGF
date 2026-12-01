<?php

namespace App\Http\Controllers;

use App\Models\Market;
use App\Models\MarketBlockage;
use App\Models\Mission;
use App\Models\User;
use App\Notifications\DgfNotice;
use App\Services\Ged;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Market follow-up (request of 27/11/2026): blockages reported by the UGP, field visits with report, photos and recommendations. */
class MarketFollowUpController extends Controller
{
    /** The UGP reports a blockage; it reaches the DSEPPP (project officer, Director, sub-directors) at once. */
    public function report(Request $request, Market $market): RedirectResponse
    {
        $access = $this->inScope($request, $market);
        abort_unless($access->hasRole('ugp'), 403);
        $data = $request->validate([
            'kind' => ['required', Rule::in(array_keys(MarketBlockage::KINDS))],
            'description' => ['required', 'string', 'min:10', 'max:5000'],
            'file' => ['nullable', 'file', 'max:'.config('dgf.max_upload_kb'), 'mimes:'.implode(',', config('dgf.allowed_mimes'))],
        ]);
        $label = MarketBlockage::KINDS[$data['kind']];
        $document = $request->hasFile('file')
            ? Ged::store($market->project, $request->file('file'), $request->user(), ['category' => 'Documents_projets', 'title' => "Blocage {$market->reference} – {$label}"], 'V1')
            : null;
        $blockage = $market->blockages()->create(['kind' => $data['kind'], 'description' => $data['description'], 'document_id' => $document?->id, 'reported_by' => $request->user()->id]);
        Audit::write('market.blockage', $blockage, null, ['kind' => $data['kind']]);

        $dseppp = User::query()->where('status', 'active')->whereHas('assignments', fn ($q) => $q->whereIn('role_code', ['directeur', 'sous_directeur']))->get();
        $dseppp->push($market->project->responsible)->filter()->unique('id')
            ->each(fn (User $u) => $u->notify(new DgfNotice("Blocage signalé : {$market->reference}", "{$label} – {$market->title} ({$market->project->code}).", '/projets/marches/execution')));

        return back();
    }

    /** The DSEPPP records how the blockage was lifted. */
    public function lift(Request $request, MarketBlockage $blockage): RedirectResponse
    {
        $access = $this->inScope($request, $blockage->market);
        abort_unless(! $access->isExternal() && $access->allows('projets', 'M'), 403);
        abort_if($blockage->status === 'leve', 422, 'Ce blocage est déjà levé.');
        $data = $request->validate(['resolution' => ['required', 'string', 'min:5', 'max:2000']]);
        $blockage->update([...$data, 'status' => 'leve', 'resolved_by' => $request->user()->id, 'resolved_at' => now()]);
        Audit::write('market.blockage.lift', $blockage, ['status' => 'signale'], $data);

        return back();
    }

    /** Field visit on a market, programmed by the UGP or the DSEPPP; it also appears in the Missions module. */
    public function plan(Request $request, Market $market): RedirectResponse
    {
        $this->authorizeVisit($request, $market);
        $data = $request->validate(['starts_on' => ['required', 'date'], 'object' => ['required', 'string', 'max:255'], 'dseppp_associated' => ['boolean']]);
        $mission = Mission::query()->create([
            'object' => $data['object'], 'kind' => 'terrain', 'location' => $market->title, 'starts_on' => $data['starts_on'], 'ends_on' => $data['starts_on'],
            'status' => 'planifiee', 'requested_by' => $request->user()->id, 'market_id' => $market->id, 'dseppp_associated' => $data['dseppp_associated'] ?? false,
        ]);
        $mission->projects()->sync([$market->project_id]);
        Audit::write('market.visit', $mission, null, $data);

        return back();
    }

    /** After the visit: report, photos and recommendations (one per line, followed in the Recommendations module). */
    public function complete(Request $request, Mission $mission): RedirectResponse
    {
        abort_unless($mission->market, 404);
        $this->authorizeVisit($request, $mission->market);
        abort_if($mission->status === 'realisee', 422, 'Le compte rendu de cette visite est déjà déposé.');
        $data = $request->validate([
            'report' => ['required', 'string', 'min:20'],
            'recommendations' => ['nullable', 'string', 'max:5000'],
            'photos' => ['array', 'max:10'],
            'photos.*' => ['file', 'max:'.config('dgf.max_upload_kb'), 'mimes:png,jpg,jpeg,pdf'],
        ]);
        $market = $mission->market;
        $photos = collect($request->file('photos', []))->map(fn ($file, $i) => Ged::store($market->project, $file, $request->user(), ['category' => 'Documents_projets', 'title' => "Visite {$market->reference} – photo ".($i + 1)], 'V1')->id);
        $mission->update(['report' => $data['report'], 'photos' => $photos->all(), 'status' => 'realisee']);
        collect(preg_split('/\R/', $data['recommendations'] ?? ''))->map(fn ($l) => trim($l))->filter()
            ->each(fn ($label) => $mission->recommendations()->create(['project_id' => $market->project_id, 'source' => 'Visite de terrain', 'label' => $label]));
        Audit::write('market.visit.report', $mission, null, ['photos' => $photos->count()]);

        return back();
    }

    private function authorizeVisit(Request $request, Market $market): void
    {
        $access = $this->inScope($request, $market);
        abort_unless($access->hasRole('ugp') || $access->allows('missions', 'C'), 403);
    }

    private function inScope(Request $request, Market $market): Access
    {
        $access = Access::for($request->user());
        abort_unless($access->projects()->whereKey($market->project_id)->exists(), 403);

        return $access;
    }
}
