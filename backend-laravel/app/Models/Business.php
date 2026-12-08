<?php

namespace App\Models;

use App\Models\Concerns\HasUuid;
use App\Support\Seo\SeoTracker;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Business extends Model
{
    use HasUuid;

    const CREATED_AT = 'createdAt';
    const UPDATED_AT = 'updatedAt';

    protected $table = 'businesses';

    protected $fillable = [
        'ownerId', 'createdById', 'name', 'slug', 'description', 'seoTitle', 'seoDescription', 'seoKeywords', 'categoryId',
        'status', 'subscriptionPlan', 'businessType', 'email', 'phone', 'whatsappNumber', 'website',
        'addressLine1', 'addressLine2', 'city', 'state', 'postalCode', 'country',
        'latitude', 'longitude', 'googlePlaceId', 'googleReviewUrl',
        'instagramUsername', 'facebookPageUrl', 'youtubeUrl', 'preferredReviewChannel',
        'logoUrl', 'coverImageUrl', 'isVerified', 'avgRating', 'reviewCount',
        'leadCount', 'viewCount', 'features', 'aiReview', 'aiReviewViews', 'aiReviewCopies',
        'oneReviewViews', 'oneReviewTaps', 'oneReviewStyle', 'socialLinks', 'featureExpiry', 'multiQrScans',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'isVerified' => 'boolean',
            'avgRating' => 'float',
            'reviewCount' => 'integer',
            'leadCount' => 'integer',
            'viewCount' => 'integer',
            // App\Support\BusinessFeatures; null = every feature.
            'features' => 'array',
            'aiReview' => 'array',
            'aiReviewViews' => 'integer',
            'aiReviewCopies' => 'integer',
            'oneReviewViews' => 'integer',
            'oneReviewTaps' => 'array',
            'multiQrScans' => 'array',
            'socialLinks' => 'array',
            // App\Support\FeaturePlans: { FEATURE: end date } for timed features.
            'featureExpiry' => 'array',
        ];
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'ownerId');
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'createdById');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'categoryId');
    }

    public function photos(): HasMany
    {
        return $this->hasMany(BusinessPhoto::class, 'businessId');
    }

    public function hours(): HasMany
    {
        return $this->hasMany(BusinessHours::class, 'businessId');
    }

    public function services(): HasMany
    {
        return $this->hasMany(Service::class, 'businessId');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class, 'businessId');
    }

    public function leads(): HasMany
    {
        return $this->hasMany(Lead::class, 'businessId');
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class, 'businessId');
    }

    public function site(): HasOne
    {
        return $this->hasOne(BusinessSite::class, 'businessId');
    }

    public function card(): HasOne
    {
        return $this->hasOne(BusinessCard::class, 'businessId');
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'businessId');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'businessId');
    }

    public function reviewQrCodes(): HasMany
    {
        return $this->hasMany(ReviewQrCode::class, 'businessId');
    }

    public function reviewScans(): HasMany
    {
        return $this->hasMany(ReviewScan::class, 'businessId');
    }

    public function seoPages(): HasMany
    {
        return $this->hasMany(SeoPage::class, 'businessId');
    }

    // Going live, coming down, a new address or new SEO text all change what
    // Google should have, so the tracked pages follow (App\Support\Seo\SeoTracker).
    protected static function booted(): void
    {
        static::saved(function (Business $business) {
            if ($business->wasRecentlyCreated || $business->wasChanged(['status', 'slug', 'name', 'description', 'seoTitle', 'seoDescription', 'seoKeywords', 'features'])) {
                SeoTracker::sync($business);
            }
        });
        static::deleted(fn (Business $business) => SeoPage::where('businessId', $business->id)->delete());
    }
}
