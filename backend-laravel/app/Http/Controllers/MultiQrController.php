<?php

namespace App\Http\Controllers;

use App\Exceptions\ApiException;
use App\Models\Business;
use App\Support\ApiResponse;
use App\Support\BusinessAccess;
use App\Support\BusinessFeatures;
use App\Support\MultiQr;
use Illuminate\Http\Request;

// Multi QR (App\Support\MultiQr): each link's QR code and its scans, for the
// people who manage the business.
class MultiQrController extends Controller
{
    public function show(Request $request, string $id)
    {
        $business = Business::find($id);
        if (! $business) {
            throw ApiException::notFound('Business not found');
        }
        BusinessAccess::assertCanManage($request->attributes->get('auth'), $business);
        BusinessFeatures::assert($business, BusinessFeatures::MULTI_QR);

        return ApiResponse::ok([
            'live' => MultiQr::live($business),
            'published' => $business->status === 'PUBLISHED',
            'items' => MultiQr::items($business),
        ]);
    }
}
