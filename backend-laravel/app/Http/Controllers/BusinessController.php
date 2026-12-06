<?php

namespace App\Http\Controllers;

use App\Exceptions\ApiException;
use App\Models\Business;
use App\Models\BusinessHours;
use App\Models\BusinessPhoto;
use App\Models\BusinessSite;
use App\Models\Category;
use App\Models\Product;
use App\Models\ReviewQrCode;
use App\Models\Service;
use App\Models\User;
use App\Support\ApiResponse;
use App\Support\BusinessAccess;
use App\Support\BusinessFeatures;
use App\Support\Pagination;
use App\Support\Points;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class BusinessController extends Controller
{
    private function assertOwnerOrAdmin(array $actor, Business $business): void
    {
        BusinessAccess::assertCanManage($actor, $business);
    }

    private function businessRules(bool $partial = false): array
    {
        $required = $partial ? 'sometimes' : 'required';

        return [
            'name' => [$required, 'string', 'min:2', 'max:150'],
            // Optional on create — generated from the name when left out.
            'slug' => ['sometimes', 'string', 'min:2', 'max:56', 'regex:/^[a-z0-9-]+$/'],
            'description' => ['nullable', 'string', 'max:2000'],
            // What Google shows (the dashboard's SEO section); empty falls
            // back to text written from the listing (App\Support\Seo\SeoMeta).
            'seoTitle' => ['nullable', 'string', 'max:70'],
            'seoDescription' => ['nullable', 'string', 'max:170'],
            'seoKeywords' => ['nullable', 'string', 'max:255'],
            // A category from the list, or "Other" with the business's own (categoryName).
            'categoryId' => [$partial ? 'sometimes' : 'required_without:categoryName', 'nullable', 'uuid'],
            'categoryName' => ['sometimes', 'nullable', 'string', 'min:2', 'max:60'],
            // A label for discovery, not a different feature set — B2B
            // businesses are ordinary listings, just filterable by this.
            'businessType' => ['sometimes', 'nullable', 'in:B2C,B2B'],
            'email' => ['nullable', 'email'],
            'phone' => [$required, 'string', 'min:7', 'max:20'],
            // The visiting card's WhatsApp button; the phone is used when empty.
            'whatsappNumber' => ['sometimes', 'nullable', 'string', 'min:7', 'max:20'],
            'website' => ['nullable', 'url'],
            'addressLine1' => [$required, 'string', 'min:1', 'max:200'],
            'addressLine2' => ['nullable', 'string', 'max:200'],
            'city' => [$required, 'string', 'min:1', 'max:100'],
            'state' => [$required, 'string', 'min:1', 'max:50'],
            // Optional.
            'postalCode' => ['sometimes', 'nullable', 'string', 'max:20'],
            'country' => ['sometimes', 'string', 'size:2'],
            'latitude' => [$required, 'numeric', 'min:-90', 'max:90'],
            'longitude' => [$required, 'numeric', 'min:-180', 'max:180'],
            'logoUrl' => ['nullable', 'url'],
            'coverImageUrl' => ['nullable', 'url'],
            ...self::ownerRules('sometimes'),
        ];
    }

    private function uniqueSlug(string $value): string
    {
        $base = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($value)), '-');
        // The slug is also the website's subdomain (config/sites.php): a DNS
        // label is at most 63 characters, so leave room for a "-NN" suffix,
        // and never take a reserved name such as "www".
        $base = trim(substr($base, 0, 56), '-') ?: 'business';
        for ($attempt = 0; $attempt < 50; $attempt++) {
            $candidate = $attempt === 0 ? $base : "{$base}-".($attempt + 1);
            if (! in_array($candidate, config('sites.reserved'), true) && ! Business::where('slug', $candidate)->exists()) {
                return $candidate;
            }
        }

        return "{$base}-".substr(bin2hex(random_bytes(3)), 0, 6);
    }

    // The login a dealer or admin can set up for a business's own team: an
    // email or a mobile number as the username, and a password.
    private static function ownerRules(string $presence): array
    {
        return [
            'owner' => [$presence, 'array'],
            // Optional: a new login is named after the business when left out.
            'owner.firstName' => ['sometimes', 'nullable', 'string', 'max:80'],
            'owner.lastName' => ['sometimes', 'nullable', 'string', 'max:80'],
            'owner.username' => ['required_with:owner', 'string', 'max:255'],
            'owner.phone' => ['nullable', 'string', 'min:7', 'max:20'],
            'owner.password' => ['required_with:owner', 'string', 'min:8', 'max:72'],
        ];
    }

    // Works out the email/phone the username stands for and checks it can
    // be used, before anything is written. An existing customer or owner
    // account is reused; a staff account never is.
    private function checkOwnerLogin(array $owner): array
    {
        $username = trim($owner['username']);
        if (str_contains($username, '@')) {
            if (filter_var($username, FILTER_VALIDATE_EMAIL) === false) {
                throw ApiException::badRequest('Enter a valid email address or 10-digit mobile number as the username');
            }
            $email = strtolower($username);
            $phone = ! empty($owner['phone']) ? (User::normalizePhone($owner['phone']) ?? $owner['phone']) : null;
        } else {
            $phone = User::normalizePhone($username);
            if (! $phone) {
                throw ApiException::badRequest('Enter a valid email address or 10-digit mobile number as the username');
            }
            $email = null;
        }

        $existing = User::findByLogin($username);
        if ($existing && in_array($existing->role, ['ADMIN', 'DEALER'], true)) {
            throw ApiException::badRequest("This username belongs to a staff account and can't be used as a business login");
        }
        foreach (['email' => $email, 'phone' => $phone] as $field => $value) {
            if (! $value) {
                continue;
            }
            $taken = User::where($field, $value)->first();
            if ($taken && $taken->id !== $existing?->id) {
                throw ApiException::conflict(
                    ($field === 'email' ? 'That email' : 'That phone number').' is already registered to another account'
                );
            }
        }

        return ['owner' => $owner, 'email' => $email, 'phone' => $phone, 'existing' => $existing];
    }

    // Inside the caller's transaction: the account the listing goes to.
    private function ownerAccount(array $login, array $actor, string $businessName): User
    {
        $account = $login['existing'];
        if ($account) {
            // Reuse the account; promote a plain customer to a business owner.
            if ($account->role === 'CUSTOMER') {
                $account->update(['role' => 'BUSINESS_OWNER']);
            }

            return $account;
        }

        return User::create([
            'email' => $login['email'],
            'phone' => $login['phone'],
            'passwordHash' => Hash::make($login['owner']['password']),
            'firstName' => trim((string) ($login['owner']['firstName'] ?? '')) ?: mb_substr($businessName, 0, 80),
            'lastName' => trim((string) ($login['owner']['lastName'] ?? '')),
            'role' => 'BUSINESS_OWNER',
            'status' => 'ACTIVE',
            // Remember who set this account up so the dealer can manage it
            // later (e.g. reset the password on the owner's behalf).
            'createdById' => $actor['sub'],
        ]);
    }

    private function ownerAccountPayload(User $account, array $login): array
    {
        return [
            'username' => $account->email ?? $account->phone,
            'email' => $account->email,
            'created' => ! $login['existing'],
        ];
    }

    public function store(Request $request)
    {
        $actor = $request->attributes->get('auth');
        $rules = $this->businessRules();
        if ($actor['role'] === 'DEALER') {
            // A dealer adds the basics; the phone and address are filled in
            // later from the business's Manage page.
            $rules['phone'] = ['nullable', 'string', 'min:7', 'max:20'];
            $rules['addressLine1'] = ['nullable', 'string', 'max:200'];
        }
        self::stripPhoneSpaces($request);
        $data = $request->validate([...$rules, ...BusinessFeatures::rules()]);
        $owner = $data['owner'] ?? null;
        unset($data['owner']);
        // What the business gets: a dealer picks (and pays a point for) each
        // feature; an admin may pick too, free; otherwise it gets them all.
        $features = array_key_exists('features', $data) || $actor['role'] === 'DEALER'
            ? BusinessFeatures::clean($data['features'] ?? [])
            : null;
        unset($data['features']);
        if ($actor['role'] === 'BUSINESS_OWNER') {
            $features = null;
        }
        $data['features'] = $features;
        $data['country'] = $data['country'] ?? 'IN';
        // Explicit rather than relying on the DB column default — Eloquent
        // doesn't reload a row after create(), so the response would show
        // null here instead of the value MySQL actually stored.
        $data['businessType'] = $data['businessType'] ?? 'B2C';
        $data['slug'] = $this->uniqueSlug($data['slug'] ?? $data['name']);

        $this->resolveCategory($data);
        if (! Category::find($data['categoryId'] ?? null)) {
            throw ApiException::badRequest('Invalid categoryId');
        }

        $isStaff = in_array($actor['role'], ['DEALER', 'ADMIN'], true);
        $initialStatus = $isStaff ? 'PUBLISHED' : 'PENDING_APPROVAL';

        // Dealers spend a point per feature — check up front so we never
        // create an owner account and then reject the request.
        Points::assertCanAfford($actor, $features ?? []);

        // Plain owners always own their listings. Dealers and admins may
        // instead supply a login for the business's own team; the listing is
        // then assigned to that account so the business can sign in and
        // manage it themselves.
        if (! $owner || ! $isStaff) {
            $business = DB::transaction(function () use ($data, $actor, $initialStatus, $isStaff, $features) {
                $business = Business::create([
                    ...$data,
                    'ownerId' => $actor['sub'],
                    'createdById' => $actor['sub'],
                    'status' => $initialStatus,
                    'isVerified' => $isStaff,
                ]);
                BusinessHours::createDefaultsFor($business->id);
                foreach ($features ?? [] as $feature) {
                    Points::buyFeature($actor, $business, $feature);
                }

                return $business;
            });
            SeoController::fillMissingSeo($business);

            return ApiResponse::created($business->fresh());
        }

        $login = $this->checkOwnerLogin($owner);

        $result = DB::transaction(function () use ($data, $actor, $initialStatus, $isStaff, $login, $features) {
            $ownerRecord = $this->ownerAccount($login, $actor, $data['name']);

            $business = Business::create([
                ...$data,
                'ownerId' => $ownerRecord->id,
                'createdById' => $actor['sub'],
                'status' => $initialStatus,
                'isVerified' => $isStaff,
            ]);
            BusinessHours::createDefaultsFor($business->id);

            foreach ($features ?? [] as $feature) {
                Points::buyFeature($actor, $business, $feature);
            }

            return [$business, $this->ownerAccountPayload($ownerRecord, $login)];
        });
        [$business, $ownerAccount] = $result;
        SeoController::fillMissingSeo($business);
        $result = [...$business->fresh()->toArray(), 'ownerAccount' => $ownerAccount];

        // A welcome email with the new login (when a fresh account was
        // created) would be sent here — mailer is not part of this
        // core-module pass, see backend-laravel/README.md.

        return ApiResponse::created($result);
    }

    public function index(Request $request)
    {
        $request->validate([
            'categoryId' => ['sometimes', 'nullable', 'uuid'],
            'city' => ['sometimes', 'nullable', 'string'],
        ]);
        $pagination = Pagination::parse($request->query());

        $query = Business::where('status', 'PUBLISHED');
        if ($categoryId = $request->query('categoryId')) {
            $query->where('categoryId', $categoryId);
        }
        if ($city = $request->query('city')) {
            $query->where('city', $city);
        }

        $total = (clone $query)->count();
        $items = $query->orderByDesc('avgRating')->orderByDesc('reviewCount')
            ->skip($pagination['skip'])->take($pagination['take'])
            ->with(['category', 'photos' => fn ($q) => $q->orderBy('sortOrder')->limit(1)])
            ->get();

        return ApiResponse::paginated($items, ['page' => $pagination['page'], 'pageSize' => $pagination['pageSize'], 'total' => $total]);
    }

    public function mine(Request $request)
    {
        $actor = $request->attributes->get('auth');
        $pagination = Pagination::parse($request->query());

        // Dealers also see the listings they created and handed to a
        // business team's own login, so they can keep managing them.
        $query = $actor['role'] === 'DEALER'
            ? Business::where(fn ($q) => $q->where('ownerId', $actor['sub'])->orWhere('createdById', $actor['sub']))
            : Business::where('ownerId', $actor['sub']);
        if ($search = trim((string) $request->query('search'))) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('city', 'like', "%{$search}%")
                ->orWhere('phone', 'like', "%{$search}%"));
        }
        $total = (clone $query)->count();
        // id breaks ties, so listings made in the same second page steadily.
        $items = $query->orderByDesc('createdAt')->orderByDesc('id')
            ->skip($pagination['skip'])->take($pagination['take'])
            ->with('category')->get();

        return ApiResponse::paginated($items, ['page' => $pagination['page'], 'pageSize' => $pagination['pageSize'], 'total' => $total]);
    }

    public function show(string $slug)
    {
        $business = Business::where('slug', $slug)->with([
            'category',
            'photos' => fn ($q) => $q->orderBy('sortOrder'),
            'hours' => fn ($q) => $q->orderBy('dayOfWeek'),
            'services' => fn ($q) => $q->where('isActive', true),
            'reviews' => fn ($q) => $q->orderByDesc('createdAt')->limit(10)->with(['user:id,firstName,lastName,avatarUrl']),
        ])->first();

        if (! $business) {
            throw ApiException::notFound('Business not found');
        }

        $business->increment('viewCount');

        return ApiResponse::ok($business);
    }

    public function manage(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $business = Business::with([
            'category',
            'photos' => fn ($q) => $q->orderBy('sortOrder'),
            'hours' => fn ($q) => $q->orderBy('dayOfWeek'),
            'services' => fn ($q) => $q->orderBy('createdAt'),
        ])->withCount(['reviews'])->find($id);

        if (! $business) {
            throw ApiException::notFound('Business not found');
        }
        $this->assertOwnerOrAdmin($actor, $business);

        return ApiResponse::ok($business);
    }

    private function findOrFail(string $id): Business
    {
        $business = Business::find($id);
        if (! $business) {
            throw ApiException::notFound('Business not found');
        }

        return $business;
    }

    public function update(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $this->assertOwnerOrAdmin($actor, $business);

        self::stripPhoneSpaces($request);
        $data = $request->validate($this->businessRulesForUpdate());
        $this->resolveCategory($data);
        if (array_key_exists('categoryId', $data) && ! Category::find($data['categoryId'])) {
            throw ApiException::badRequest('Pick a category, or choose Other and type yours');
        }
        $business->update($data);
        // Saving the details (which carry the description) also fills any
        // empty SEO fields; the SEO section's own save doesn't send it.
        if (array_key_exists('description', $data)) {
            SeoController::fillMissingSeo($business);
        }

        return ApiResponse::ok($business);
    }

    // Phone numbers are kept without spaces ("+91 98765 43210" → "+919876543210"), however they were typed or pasted.
    public static function stripPhoneSpaces(Request $request): void
    {
        $clean = fn ($v) => is_string($v) ? preg_replace('/[\s\x{00A0}\x{2000}-\x{200B}\x{202F}\x{205F}\x{3000}\x{FEFF}]+/u', '', $v) : $v;
        $request->merge(collect(['phone', 'whatsappNumber'])->filter(fn ($k) => $request->has($k))->mapWithKeys(fn ($k) => [$k => $clean($request->input($k))])->all());
        if (is_array($owner = $request->input('owner')) && isset($owner['phone'])) {
            $request->merge(['owner' => [...$owner, 'phone' => $clean($owner['phone'])]]);
        }
    }

    // "Other" in the category list: the name typed becomes the category (Category::named).
    private function resolveCategory(array &$data): void
    {
        $name = trim((string) ($data['categoryName'] ?? ''));
        unset($data['categoryName']);
        if ($name !== '') {
            $data['categoryId'] = Category::named($name)->id;
        }
    }

    private function businessRulesForUpdate(): array
    {
        $rules = $this->businessRules(partial: true);
        unset($rules['owner'], $rules['owner.firstName'], $rules['owner.lastName'], $rules['owner.username'], $rules['owner.phone'], $rules['owner.password']);

        return $rules;
    }

    public function destroy(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        // Whoever manages it can delete it — the owner, an admin, or the
        // dealer who created it (so they can undo a listing made by mistake).
        $this->assertOwnerOrAdmin($actor, $business);

        // Return any issued QR boards to the unassigned pool first. Without
        // this the board keeps its "assigned" status while losing the
        // business behind it, leaving a printed board that can neither be
        // scanned nor re-claimed.
        $refunded = DB::transaction(function () use ($actor, $business, $id) {
            ReviewQrCode::where('businessId', $id)->update([
                'businessId' => null, 'status' => 'UNASSIGNED', 'assignedAt' => null, 'assignedById' => null, 'channel' => null,
            ]);
            $refunded = Points::refundForBusiness($actor, $business);
            $business->delete();

            return $refunded;
        });

        return ApiResponse::ok(['refundedPoints' => $refunded]);
    }

    /**
     * Which features a business has. The dealer who set it up pays a point
     * for each one added and gets it back for each one taken away; an admin
     * changes them for free. The business itself can't change them.
     */
    public function updateFeatures(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $canChange = $actor['role'] === 'ADMIN' || ($actor['role'] === 'DEALER' && $business->createdById === $actor['sub']);
        if (! $canChange) {
            throw ApiException::forbidden('Only the dealer who set up this business, or an admin, can change its features');
        }
        $data = $request->validate(['features' => ['present', 'array'], 'features.*' => BusinessFeatures::rules()['features.*']]);

        $before = BusinessFeatures::of($business);
        $after = BusinessFeatures::clean($data['features']);
        $added = array_values(array_diff($after, $before));
        $removed = array_values(array_diff($before, $after));

        // A timed feature that's paid for runs to its end date: a dealer
        // can't switch it off early, as it isn't refunded (FeaturePlans).
        if ($actor['role'] === 'DEALER') {
            foreach ($removed as $feature) {
                $expiry = BusinessFeatures::expiry($business, $feature);
                if ($expiry && $expiry->isFuture()) {
                    throw ApiException::badRequest(BusinessFeatures::LABELS[$feature].' is paid until '.$expiry->format('j M Y').'. It switches off by itself then unless you renew it.');
                }
            }
        }
        Points::assertCanAfford($actor, $added);

        [$spent, $refunded] = DB::transaction(function () use ($actor, $business, $after, $added, $removed) {
            $refunded = 0;
            foreach ($removed as $feature) {
                $refunded += Points::refundFeature($actor, $business, $feature);
            }
            $expiry = array_diff_key(is_array($business->featureExpiry) ? $business->featureExpiry : [], array_flip($removed));
            $business->forceFill(['featureExpiry' => $expiry ?: null]);
            $spent = 0;
            foreach ($added as $feature) {
                $spent += Points::buyFeature($actor, $business, $feature);
            }
            $business->update(['features' => $after]);

            return [$spent, $refunded];
        });

        return ApiResponse::ok([
            'features' => $after,
            'added' => $added,
            'removed' => $removed,
            'spentPoints' => $spent,
            'refundedPoints' => $refunded,
            'featureExpiry' => $business->fresh()->featureExpiry,
        ]);
    }

    // Renews a timed feature (FeaturePlans): the dealer pays its renewal points
    // and it runs for another term, from its end date if that's still ahead.
    // An expired feature comes back on. Admins renew for free.
    public function renewFeature(Request $request, string $id, string $feature)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $canChange = $actor['role'] === 'ADMIN' || ($actor['role'] === 'DEALER' && $business->createdById === $actor['sub']);
        if (! $canChange) {
            throw ApiException::forbidden('Only the dealer who set up this business, or an admin, can renew its features');
        }
        if (! in_array($feature, BusinessFeatures::of($business), true)) {
            throw ApiException::badRequest('This business does not have that feature');
        }
        if (! BusinessFeatures::expiry($business, $feature)) {
            throw ApiException::badRequest(BusinessFeatures::LABELS[$feature].' has no end date, so there is nothing to renew');
        }
        Points::assertCanAfford($actor, [$feature], true);

        $spent = DB::transaction(fn () => Points::buyFeature($actor, $business, $feature, true));
        $expiry = BusinessFeatures::expiry($business->fresh(), $feature);

        return ApiResponse::ok([
            'feature' => $feature,
            'expiresAt' => $expiry?->toIso8601String(),
            'spentPoints' => $spent,
        ]);
    }

    // Dealers only: a draft copy of a listing they manage, as a head start on
    // a similar one (another branch, another shop of the same kind). It
    // copies what the listing shows — details, hours, services, photos,
    // products and website — and the same features, a point each. The
    // copy is a different business, so it gets its own login (`owner`, as
    // in store) and is assigned to that account.
    // Reviews, leads, bookings, orders, QR boards and the Google review link
    // belong to the original business and stay with it.
    public function duplicate(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $source = Business::with(['photos', 'hours', 'services', 'site'])->find($id);
        if (! $source) {
            throw ApiException::notFound('Business not found');
        }
        $this->assertOwnerOrAdmin($actor, $source);
        $data = $request->validate([...self::ownerRules('required'), 'name' => ['nullable', 'string', 'min:2', 'max:150']]);
        $owner = $data['owner'];
        $name = trim((string) ($data['name'] ?? ''));
        // The dealer names the copy; without a name it is marked as a copy.
        $name = mb_strlen($name) >= 2 ? $name : mb_substr($source->name, 0, 143).' (Copy)';
        $features = BusinessFeatures::of($source);
        Points::assertCanAfford($actor, $features);
        $login = $this->checkOwnerLogin($owner);

        return DB::transaction(function () use ($actor, $source, $login, $features, $name) {
            $ownerRecord = $this->ownerAccount($login, $actor, $name);
            $copy = Business::create([
                ...$source->only([
                    'description', 'categoryId', 'subscriptionPlan', 'businessType', 'email', 'phone', 'website',
                    'addressLine1', 'addressLine2', 'city', 'state', 'postalCode', 'country', 'latitude', 'longitude',
                    'instagramUsername', 'facebookPageUrl', 'youtubeUrl', 'socialLinks', 'preferredReviewChannel', 'logoUrl', 'coverImageUrl',
                ]),
                'name' => $name,
                'slug' => $this->uniqueSlug($name),
                'ownerId' => $ownerRecord->id,
                'createdById' => $actor['sub'],
                // A draft, so a copy with the same details never shows up
                // publicly until the dealer has made it its own.
                'status' => 'DRAFT',
                'isVerified' => false,
                'features' => $features,
            ]);

            foreach ($source->photos as $photo) {
                BusinessPhoto::create([...$photo->only(['url', 'caption', 'sortOrder']), 'businessId' => $copy->id]);
            }
            foreach ($source->hours as $hours) {
                BusinessHours::create([...$hours->only(['dayOfWeek', 'openTime', 'closeTime', 'isClosed']), 'businessId' => $copy->id]);
            }
            BusinessHours::createDefaultsFor($copy->id);
            foreach ($source->services as $service) {
                Service::create([...$service->only(['name', 'description', 'priceCents', 'currency', 'durationMins', 'isActive']), 'businessId' => $copy->id]);
            }
            foreach (Product::where('businessId', $source->id)->get() as $product) {
                Product::create([...$product->only([
                    'name', 'slug', 'description', 'priceCents', 'compareAtCents', 'currency',
                    'imageUrl', 'sku', 'trackStock', 'stock', 'isActive', 'sortOrder',
                ]), 'businessId' => $copy->id]);
            }
            if ($source->site) {
                // Offline until the dealer publishes the copy themselves.
                BusinessSite::create([...$source->site->only([
                    'siteType', 'templateId', 'projectData', 'html', 'css', 'sliderImages', 'galleryImages',
                    'deliveryFeeCents', 'freeDeliveryAboveCents', 'acceptsOnlinePayment',
                ]), 'businessId' => $copy->id, 'isPublished' => false]);
            }

            foreach ($features as $feature) {
                Points::buyFeature($actor, $copy, $feature);
            }

            return ApiResponse::created([...$copy->toArray(), 'ownerAccount' => $this->ownerAccountPayload($ownerRecord, $login)]);
        });
    }

    public function submit(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $this->assertOwnerOrAdmin($actor, $business);
        // Staff listings go live without review, as they do when created
        // (see store) — this is how a dealer publishes a cloned draft.
        $isStaff = in_array($actor['role'], ['DEALER', 'ADMIN'], true);
        $business->update(['status' => $isStaff ? 'PUBLISHED' : 'PENDING_APPROVAL']);

        return ApiResponse::ok($business);
    }

    public function addPhoto(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $this->assertOwnerOrAdmin($actor, $business);

        $data = $request->validate([
            'url' => ['required', 'url'],
            'caption' => ['nullable', 'string', 'max:200'],
            'sortOrder' => ['sometimes', 'integer', 'min:0'],
        ]);
        // Appended after whatever is already there, so photos show in the
        // order they were uploaded — not every one of them tied at 0.
        $data['sortOrder'] = $data['sortOrder'] ?? ((int) BusinessPhoto::where('businessId', $id)->max('sortOrder') + 1);

        $photo = BusinessPhoto::create([...$data, 'businessId' => $id]);

        return ApiResponse::created($photo);
    }

    public function removePhoto(Request $request, string $id, string $photoId)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $this->assertOwnerOrAdmin($actor, $business);
        // Only this business's own photo.
        BusinessPhoto::where('id', $photoId)->where('businessId', $id)->delete();

        return ApiResponse::noContent();
    }

    // The Services photos in a new order: ids first to last.
    public function reorderPhotos(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $this->assertOwnerOrAdmin($actor, $business);
        $data = $request->validate(['ids' => ['required', 'array', 'max:200'], 'ids.*' => ['required', 'string']]);
        DB::transaction(function () use ($id, $data) {
            foreach (array_values($data['ids']) as $i => $photoId) {
                BusinessPhoto::where('id', $photoId)->where('businessId', $id)->update(['sortOrder' => $i]);
            }
        });

        return ApiResponse::ok(BusinessPhoto::where('businessId', $id)->orderBy('sortOrder')->get());
    }

    public function updatePhoto(Request $request, string $id, string $photoId)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $this->assertOwnerOrAdmin($actor, $business);

        // Edit: a new picture (url) and/or its caption.
        $data = $request->validate([
            'caption' => ['nullable', 'string', 'max:200'],
            'url' => ['sometimes', 'url:http,https', 'max:2048'],
        ]);
        $photo = BusinessPhoto::where('id', $photoId)->where('businessId', $id)->first();
        if (! $photo) {
            throw ApiException::notFound('Photo not found');
        }
        $photo->update($data);

        return ApiResponse::ok($photo);
    }

    public function setHours(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $this->assertOwnerOrAdmin($actor, $business);

        $data = $request->validate([
            'hours' => ['required', 'array', 'min:1', 'max:7'],
            'hours.*.dayOfWeek' => ['required', 'integer', 'min:0', 'max:6'],
            'hours.*.openTime' => ['required', 'regex:/^\d{2}:\d{2}$/'],
            'hours.*.closeTime' => ['required', 'regex:/^\d{2}:\d{2}$/'],
            'hours.*.isClosed' => ['sometimes', 'boolean'],
        ]);

        DB::transaction(function () use ($id, $data) {
            BusinessHours::where('businessId', $id)->delete();
            foreach ($data['hours'] as $hour) {
                BusinessHours::create([
                    ...$hour,
                    'isClosed' => $hour['isClosed'] ?? false,
                    'businessId' => $id,
                ]);
            }
        });

        return ApiResponse::ok(BusinessHours::where('businessId', $id)->orderBy('dayOfWeek')->get());
    }

    public function addService(Request $request, string $id)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $this->assertOwnerOrAdmin($actor, $business);

        $data = $request->validate([
            'name' => ['required', 'string', 'min:1', 'max:150'],
            'description' => ['nullable', 'string', 'max:1000'],
            'priceCents' => ['required', 'integer', 'min:0'],
            'currency' => ['sometimes', 'string', 'size:3'],
            'durationMins' => ['sometimes', 'integer', 'min:5', 'max:1440'],
        ]);
        $data['currency'] = $data['currency'] ?? 'INR';
        $data['durationMins'] = $data['durationMins'] ?? 60;
        $data['isActive'] = true;

        return ApiResponse::created(Service::create([...$data, 'businessId' => $id]));
    }

    public function updateService(Request $request, string $id, string $serviceId)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $this->assertOwnerOrAdmin($actor, $business);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'min:1', 'max:150'],
            'description' => ['nullable', 'string', 'max:1000'],
            'priceCents' => ['sometimes', 'integer', 'min:0'],
            'currency' => ['sometimes', 'string', 'size:3'],
            'durationMins' => ['sometimes', 'integer', 'min:5', 'max:1440'],
            'isActive' => ['sometimes', 'boolean'],
        ]);

        // Only a service of this business — not any service by id.
        $service = Service::where('businessId', $id)->find($serviceId);
        if (! $service) {
            throw ApiException::notFound('Service not found');
        }
        $service->update($data);

        return ApiResponse::ok($service);
    }

    public function deleteService(Request $request, string $id, string $serviceId)
    {
        $actor = $request->attributes->get('auth');
        $business = $this->findOrFail($id);
        $this->assertOwnerOrAdmin($actor, $business);
        // Only a service of this business — not any service by id.
        Service::where('businessId', $id)->where('id', $serviceId)->delete();

        return ApiResponse::noContent();
    }
}
