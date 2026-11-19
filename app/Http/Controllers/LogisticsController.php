<?php

namespace App\Http\Controllers;

use App\Models\FuelEntry;
use App\Models\MaterialRequest;
use App\Models\StockItem;
use App\Models\User;
use App\Models\Vehicle;
use App\Notifications\DgfNotice;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Module 14 — logistics and general resources (CDC § 5.14). */
class LogisticsController extends Controller
{
    public function index(Request $request): Response
    {
        $access = Access::for($request->user());
        $manager = $access->allows('logistique', 'M') || $access->allows('logistique', 'V');
        $requests = MaterialRequest::query()->with(['item:id,label,unit,quantity', 'requester:id,name'])
            ->when(! $manager, fn ($q) => $q->where('requester_id', $request->user()->id)) // requesters only see their own requests
            ->latest()->get();

        return Inertia::render('logistique/index', [
            'items' => StockItem::query()->with(['movements' => fn ($q) => $q->latest()->limit(5)])->orderBy('label')->get(),
            'requests' => $requests,
            'vehicles' => $manager || $access->allows('logistique', 'L')
                ? Vehicle::query()->with(['assignee:id,name', 'fuel' => fn ($q) => $q->orderByDesc('filled_on')])->orderBy('plate')->get()->map(fn (Vehicle $v) => [
                    'id' => $v->id, 'plate' => $v->plate, 'model' => $v->model, 'assignee' => $v->assignee?->name, 'assigned_user_id' => $v->assigned_user_id, 'mileage' => $v->mileage,
                    'insurance_until' => $v->insurance_until?->toDateString(), 'next_service_on' => $v->next_service_on?->toDateString(),
                    'fuel' => $v->fuel->take(6)->map(fn (FuelEntry $f) => ['filled_on' => $f->filled_on->toDateString(), 'liters' => (float) $f->liters, 'amount' => (float) $f->amount_xof])->values(),
                    'fuel_month' => (float) $v->fuel->filter(fn ($f) => $f->filled_on->isSameMonth(now()))->sum('amount_xof'),
                ])
                : [],
            'users' => $manager ? User::query()->where('status', 'active')->orderBy('name')->get(['id', 'name']) : [],
            'can' => ['request' => $access->allows('logistique', 'C'), 'manage' => $access->allows('logistique', 'M'), 'validate' => $access->allows('logistique', 'V')],
        ]);
    }

    /** LOG-01: material request; any profile with « C » on module 14. */
    public function storeRequest(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('logistique', 'C'), 403);
        $data = $request->validate(['stock_item_id' => ['required', 'integer', Rule::exists('stock_items', 'id')], 'quantity' => ['required', 'integer', 'min:1', 'max:10000'], 'purpose' => ['nullable', 'string', 'max:255']]);
        $req = MaterialRequest::query()->create([...$data, 'requester_id' => $request->user()->id]);
        Audit::write('material.request', $req, null, $data);

        return back();
    }

    /** Hierarchical approval (Director / Sub-director, « V »); rejection needs a reason; the requester is notified. */
    public function decide(Request $request, MaterialRequest $materialRequest): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('logistique', 'V'), 403);
        abort_unless($materialRequest->status === 'soumise', 422);
        $data = $request->validate(['status' => ['required', 'in:validee,rejetee'], 'reason' => ['required_if:status,rejetee', 'nullable', 'string']]);
        $materialRequest->update(['status' => $data['status'], 'decision_reason' => $data['reason'] ?? null, 'decided_by' => $request->user()->id]);
        $materialRequest->requester->notify(new DgfNotice('Demande de matériel', 'Votre demande a été '.($data['status'] === 'validee' ? 'validée.' : 'rejetée : '.$data['reason']), '/logistique'));
        Audit::write('material.'.$data['status'], $materialRequest);

        return back();
    }

    /** Delivery of a validated request: stock goes out; refused if stock is insufficient. */
    public function deliver(Request $request, MaterialRequest $materialRequest): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('logistique', 'M'), 403);
        abort_unless($materialRequest->status === 'validee', 422, 'Seule une demande validée peut être livrée.');
        DB::transaction(function () use ($request, $materialRequest) {
            $item = StockItem::query()->lockForUpdate()->findOrFail($materialRequest->stock_item_id);
            if ($item->quantity < $materialRequest->quantity) {
                throw ValidationException::withMessages(['quantity' => "Stock insuffisant : {$item->quantity} {$item->unit} disponibles."]);
            }
            $item->decrement('quantity', $materialRequest->quantity);
            $item->movements()->create(['kind' => 'sortie', 'quantity' => -$materialRequest->quantity, 'note' => 'Livraison demande #'.$materialRequest->id, 'user_id' => $request->user()->id]);
            $materialRequest->update(['status' => 'livree']);
        });
        $materialRequest->requester->notify(new DgfNotice('Demande de matériel', 'Votre matériel est disponible.', '/logistique'));

        return back();
    }

    /** LOG-02: stock entry, or periodic inventory (absolute count, the difference is recorded). */
    public function movement(Request $request, StockItem $item): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('logistique', 'M'), 403);
        $data = $request->validate(['kind' => ['required', 'in:entree,inventaire'], 'quantity' => ['required', 'integer', 'min:0', 'max:100000'], 'note' => ['nullable', 'string', 'max:255']]);
        DB::transaction(function () use ($request, $item, $data) {
            $item = StockItem::query()->lockForUpdate()->findOrFail($item->id);
            $delta = $data['kind'] === 'entree' ? $data['quantity'] : $data['quantity'] - $item->quantity;
            $item->update(['quantity' => $item->quantity + $delta]);
            $item->movements()->create(['kind' => $data['kind'], 'quantity' => $delta, 'note' => $data['note'] ?? null, 'user_id' => $request->user()->id]);
        });

        return back();
    }

    /** LOG-03 / LOG-04: vehicle assignment and fuel consumption. */
    public function assignVehicle(Request $request, Vehicle $vehicle): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('logistique', 'M'), 403);
        $data = $request->validate(['assigned_user_id' => ['nullable', 'integer', Rule::exists('users', 'id')]]);
        $vehicle->update($data);
        Audit::write('vehicle.assign', $vehicle, null, $data);

        return back();
    }

    public function fuel(Request $request, Vehicle $vehicle): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('logistique', 'M'), 403);
        $vehicle->fuel()->create($request->validate(['filled_on' => ['required', 'date', 'before_or_equal:today'], 'liters' => ['required', 'numeric', 'gt:0', 'max:500'], 'amount_xof' => ['required', 'numeric', 'gt:0']]));

        return back();
    }
}
