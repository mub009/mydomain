<?php

namespace App\Http\Controllers;

use App\Models\WatchlistItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The logged-in user's watchlist: stocks to keep an eye on, separate from holdings. */
class WatchlistController extends Controller
{
    public const MAX = 200;

    /** Group names: letters, digits, spaces and & - _ . ( ), up to 40 characters. */
    public const GROUP_RULE = ['nullable', 'string', 'max:40', 'regex:/^[\pL\pN &\-_.()]{1,40}$/u'];

    public function index(Request $request): JsonResponse
    {
        return response()->json(['items' => $request->user()->watchlist()->orderByDesc('id')->get()->map(fn ($i) => $this->json($i))->values()]);
    }

    /** Add a stock (or update its note); adding one already on the list is fine. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'symbol' => ['required', 'string', 'max:20', 'regex:/^[A-Za-z0-9&\-.]{1,20}$/'],
            'note' => ['nullable', 'string', 'max:200'],
            'price' => ['nullable', 'numeric', 'min:0', 'max:100000000'],
            'group' => self::GROUP_RULE,
        ], ['symbol.regex' => 'That isn\'t an NSE symbol.', 'group.regex' => 'Use letters, numbers and spaces for the group name.']);
        $user = $request->user();
        $symbol = strtoupper($data['symbol']);
        $item = $user->watchlist()->where('symbol', $symbol)->first();
        if (! $item && $user->watchlist()->count() >= self::MAX) {
            return response()->json(['message' => 'Your watchlist is full ('.self::MAX.' stocks). Remove some first.'], 422);
        }
        $item ??= new WatchlistItem(['user_id' => $user->id, 'symbol' => $symbol, 'added_price' => $data['price'] ?? null]);
        if (array_key_exists('note', $data)) {
            $item->note = $data['note'];
        }
        if (array_key_exists('group', $data)) {
            $item->group_name = $this->groupName($data['group']);
        }
        $created = ! $item->exists;
        $item->save();

        return response()->json(['item' => $this->json($item)], $created ? 201 : 200);
    }

    public function destroy(Request $request, string $symbol): JsonResponse
    {
        $request->user()->watchlist()->where('symbol', strtoupper($symbol))->delete();

        return response()->json(['ok' => true]);
    }

    /** Rename a group (merges into the new name if it already exists). */
    public function renameGroup(Request $request): JsonResponse
    {
        $data = $request->validate(['from' => ['required', ...array_slice(self::GROUP_RULE, 1)], 'to' => ['required', ...array_slice(self::GROUP_RULE, 1)]],
            ['to.regex' => 'Use letters, numbers and spaces for the group name.']);
        $n = $request->user()->watchlist()->where('group_name', $this->groupName($data['from']))->update(['group_name' => $this->groupName($data['to'])]);

        return response()->json(['ok' => true, 'moved' => $n]);
    }

    /** Remove a group: its stocks stay on the watchlist with no group. */
    public function ungroup(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => ['required', ...array_slice(self::GROUP_RULE, 1)]]);
        $n = $request->user()->watchlist()->where('group_name', $this->groupName($data['name']))->update(['group_name' => null]);

        return response()->json(['ok' => true, 'moved' => $n]);
    }

    private function groupName(?string $g): ?string
    {
        $g = trim(preg_replace('/\s+/u', ' ', (string) $g));

        return $g === '' ? null : mb_substr($g, 0, 40);
    }

    private function json(WatchlistItem $i): array
    {
        return ['symbol' => $i->symbol, 'group' => $i->group_name, 'note' => $i->note, 'addedPrice' => $i->added_price, 'addedAt' => $i->created_at?->toIso8601String()];
    }
}
