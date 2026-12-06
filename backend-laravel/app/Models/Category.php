<?php

namespace App\Models;

use App\Models\Concerns\HasUuid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    use HasUuid;

    const CREATED_AT = 'createdAt';
    const UPDATED_AT = null;

    protected $table = 'categories';

    protected $fillable = ['name', 'slug', 'description', 'iconUrl', 'parentId'];

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'parentId');
    }

    public function children(): HasMany
    {
        return $this->hasMany(Category::class, 'parentId');
    }

    public function businesses(): HasMany
    {
        return $this->hasMany(Business::class, 'categoryId');
    }

    /**
     * The category a business typed under "Other": an existing one with that
     * name (any letter case), or a new one. It then shows in the list for
     * everyone, and an admin can rename or remove it under Categories.
     */
    public static function named(string $name): self
    {
        $name = trim(preg_replace('/\s+/u', ' ', $name));
        $existing = self::whereRaw('lower(name) = ?', [mb_strtolower($name)])->first();
        if ($existing) {
            return $existing;
        }
        $base = \Illuminate\Support\Str::slug($name) ?: 'category';
        $slug = $base;
        for ($i = 2; self::where('slug', $slug)->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return self::create(['name' => mb_strtoupper(mb_substr($name, 0, 1)).mb_substr($name, 1), 'slug' => $slug]);
    }
}
