<?php

namespace App\Http\Controllers;

use App\Models\Equipment;
use App\Models\Ticket;
use App\Models\User;
use App\Notifications\DgfNotice;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Module 15 — IT support and equipment (CDC § 5.15). Every profile may create tickets (« C »); processing is reserved
 * to technicians, i.e. profiles with « M » on module 15 (the general administrator in the § 4.14 matrix).
 */
class ItSupportController extends Controller
{
    private const ORDER = ['nouveau', 'affecte', 'en_cours', 'resolu', 'clos'];

    public function index(Request $request): Response
    {
        $access = Access::for($request->user());
        $tech = $access->allows('informatique', 'M');
        $tickets = Ticket::query()->with(['requester:id,name', 'technician:id,name', 'equipment:id,tag,model', 'events.user:id,name'])
            ->when(! $tech, fn ($q) => $q->where('requester_id', $request->user()->id))
            ->latest()->get();
        $resolved = $tickets->whereNotNull('resolved_at');

        return Inertia::render('informatique/index', [
            'tickets' => $tickets->map(fn (Ticket $t) => [
                'id' => $t->id, 'number' => $t->number, 'category' => $t->category, 'priority' => $t->priority, 'subject' => $t->subject, 'description' => $t->description,
                'status' => $t->status, 'requester' => $t->requester?->name, 'requester_id' => $t->requester_id, 'technician' => $t->technician?->name, 'equipment' => $t->equipment?->tag,
                'created_at' => $t->created_at->toIso8601String(), 'resolved_at' => $t->resolved_at?->toIso8601String(), 'satisfaction' => $t->satisfaction,
                'events' => $t->events->sortBy('created_at')->map(fn ($e) => ['action' => $e->action, 'note' => $e->note, 'user' => $e->user?->name, 'at' => $e->created_at->toIso8601String()])->values(),
            ]),
            // INF-04: support indicators (over the visible tickets)
            'stats' => [
                'open' => $tickets->whereNotIn('status', ['resolu', 'clos'])->count(),
                'avgHours' => $resolved->count() ? round($resolved->avg(fn ($t) => $t->created_at->diffInMinutes($t->resolved_at) / 60), 1) : null,
                'byCategory' => $tickets->countBy('category'),
                'satisfaction' => $tickets->whereNotNull('satisfaction')->avg('satisfaction'),
            ],
            'equipment' => $tech ? Equipment::query()->with('assignee:id,name')->orderBy('tag')->get() : Equipment::query()->where('assigned_user_id', $request->user()->id)->get(),
            'technicians' => $tech ? User::query()->whereHas('assignments', fn ($q) => $q->where('role_code', 'admin'))->get(['id', 'name']) : [],
            'users' => $tech ? User::query()->where('status', 'active')->orderBy('name')->get(['id', 'name']) : [],
            'can' => ['create' => $access->allows('informatique', 'C'), 'process' => $tech],
        ]);
    }

    /** INF-01: any profile with « C » creates a ticket. */
    public function store(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('informatique', 'C'), 403);
        $data = $request->validate([
            'category' => ['required', 'in:incident,demande,plateforme,materiel,reseau'],
            'priority' => ['required', 'in:basse,normale,haute,critique'],
            'subject' => ['required', 'string', 'max:160'],
            'description' => ['required', 'string', 'max:3000'],
            'equipment_id' => ['nullable', 'integer', Rule::exists('equipment', 'id')],
        ]);
        $seq = Ticket::query()->where('number', 'like', 'INC-'.now()->year.'-%')->count() + 1;
        $ticket = Ticket::query()->create([...$data, 'requester_id' => $request->user()->id, 'number' => sprintf('INC-%d-%04d', now()->year, $seq)]);
        $ticket->events()->create(['user_id' => $request->user()->id, 'action' => 'creation']);

        return back();
    }

    /** Assignment and status changes: technicians only; the requester is informed of each change (INF-02). */
    public function process(Request $request, Ticket $ticket): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('informatique', 'M'), 403);
        $data = $request->validate([
            'status' => ['required', Rule::in(self::ORDER)],
            'technician_id' => ['nullable', 'integer', Rule::exists('users', 'id')],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);
        abort_if($data['status'] === 'resolu' && blank($data['note'] ?? null), 422, 'Indiquez la solution apportée.');
        $before = $ticket->only(['status', 'technician_id']);
        $ticket->update([
            'status' => $data['status'],
            'technician_id' => $data['technician_id'] ?? $ticket->technician_id ?? $request->user()->id,
            'resolved_at' => $data['status'] === 'resolu' ? now() : ($data['status'] === 'clos' ? ($ticket->resolved_at ?? now()) : null),
        ]);
        $ticket->events()->create(['user_id' => $request->user()->id, 'action' => $data['status'], 'note' => $data['note'] ?? null]);
        $ticket->requester->notify(new DgfNotice('Support informatique', "Ticket {$ticket->number} : {$data['status']}.", '/informatique'));
        Audit::write('ticket.process', $ticket, $before, $data);

        return back();
    }

    /** INF-02: satisfaction collected from the requester once the ticket is resolved. */
    public function rate(Request $request, Ticket $ticket): RedirectResponse
    {
        abort_unless($ticket->requester_id === $request->user()->id, 403);
        abort_unless(in_array($ticket->status, ['resolu', 'clos'], true), 422);
        $ticket->update(['satisfaction' => $request->validate(['satisfaction' => ['required', 'integer', 'between:1,5']])['satisfaction'], 'status' => 'clos']);
        $ticket->events()->create(['user_id' => $request->user()->id, 'action' => 'evaluation']);

        return back();
    }

    /** INF-03: equipment assignment. */
    public function assignEquipment(Request $request, Equipment $equipment): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('informatique', 'M'), 403);
        $data = $request->validate(['assigned_user_id' => ['nullable', 'integer', Rule::exists('users', 'id')], 'status' => ['required', 'in:en_service,en_panne,stock,reforme']]);
        $equipment->update($data);
        Audit::write('equipment.assign', $equipment, null, $data);

        return back();
    }
}
