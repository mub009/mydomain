<?php

namespace App\Http\Controllers;

use App\Exceptions\ApiException;
use App\Models\Business;
use App\Models\ReviewQrCode;
use App\Support\ApiResponse;
use App\Support\BusinessAccess;
use App\Support\BusinessFeatures;
use App\Support\MultiQr;
use Illuminate\Http\Request;

// Multi QR (App\Support\MultiQr): an already-generated QR board for each of
// the business's links, assigned, changed or taken off by the people who
// manage it.
class MultiQrController extends Controller
{
    private function managed(Request $request, string $id): Business
    {
        $business = Business::find($id);
        if (! $business) {
            throw ApiException::notFound('Business not found');
        }
        BusinessAccess::assertCanManage($request->attributes->get('auth'), $business);
        BusinessFeatures::assert($business, BusinessFeatures::MULTI_QR);

        return $business;
    }

    private function present(Request $request, Business $business)
    {
        return ApiResponse::ok([
            'published' => $business->status === 'PUBLISHED',
            'items' => MultiQr::items($business),
            'codes' => MultiQr::availableCodes($business, $request->attributes->get('auth')),
        ]);
    }

    public function show(Request $request, string $id)
    {
        return $this->present($request, $this->managed($request, $id));
    }

    // Assigns a code to a link — or changes the link's code: the code it
    // had stays with the business as a spare.
    public function assign(Request $request, string $id)
    {
        $business = $this->managed($request, $id);
        $actor = $request->attributes->get('auth');
        $data = $request->validate([
            'code' => ['required', 'string', 'min:4', 'max:20'],
            'link' => ['required', 'string', 'in:'.implode(',', MultiQr::keys($business))],
        ], ['link.in' => 'Set up this link first in Social Media or Contact.']);

        $cleaned = preg_replace('/[^A-Z0-9]/', '', strtoupper(trim($data['code'])));
        $code = 'MK-'.(str_starts_with($cleaned, 'MK') ? substr($cleaned, 2) : $cleaned);
        $board = ReviewQrCode::where('code', $code)->first();
        if (! $board) {
            throw ApiException::notFound("QR code {$code} was not found. Check the code printed on it.");
        }
        if ($board->status === 'DISABLED') {
            throw ApiException::badRequest("QR code {$code} has been disabled. Please use another code.");
        }
        if ($board->businessId && $board->businessId !== $business->id) {
            throw ApiException::conflict("QR code {$code} is already used by another business. Please use another code.");
        }
        if (! $board->businessId && ($actor['role'] ?? null) === 'DEALER' && $board->createdById && $board->createdById !== $actor['sub']) {
            throw ApiException::forbidden("QR code {$code} belongs to another dealer. Please use one of your own codes.");
        }

        // The link's current code becomes a spare.
        ReviewQrCode::where('businessId', $business->id)->where('channel', $data['link'])->where('id', '!=', $board->id)->update(['channel' => null]);
        $board->update([
            'channel' => $data['link'],
            ...($board->businessId ? [] : ['businessId' => $business->id, 'status' => 'ASSIGNED', 'assignedAt' => now(), 'assignedById' => $actor['sub']]),
        ]);

        return $this->present($request, $business->fresh());
    }

    // Takes the code off its link; it stays with the business as a spare.
    public function unassign(Request $request, string $id, string $link)
    {
        $business = $this->managed($request, $id);
        ReviewQrCode::where('businessId', $business->id)->where('channel', strtoupper($link))->update(['channel' => null]);

        return $this->present($request, $business->fresh());
    }
}
