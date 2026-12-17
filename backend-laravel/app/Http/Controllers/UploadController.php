<?php

namespace App\Http\Controllers;

use App\Exceptions\ApiException;
use App\Support\ApiResponse;
use App\Support\Uploads\ImageOptimizer;
use App\Support\Uploads\LogoCleaner;
use App\Support\Uploads\SvgSanitizer;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

// Single endpoint behind every "upload an image" button in the app —
// business photos/logo/cover, product images, and category icons. Stores
// to DigitalOcean Spaces (an S3-compatible disk — see config/filesystems.php
// "spaces" and README "Image uploads (DigitalOcean Spaces)") and hands
// back the CDN URL a form field just saves like any other URL. `purpose`
// only decides the storage folder, the caller's allowed role, and (for
// "posters") whether SVG is accepted — every purpose still writes to the
// same disk through the same validation path.
class UploadController extends Controller
{
    private const PURPOSES = [
        'business-photos' => ['folder' => 'businesses/photos', 'roles' => ['BUSINESS_OWNER', 'DEALER', 'ADMIN']],
        // Logos are cleaned up (LogoCleaner): plain background removed, trimmed, enlarged and stored lossless.
        'business-logo' => ['folder' => 'businesses/logos', 'roles' => ['BUSINESS_OWNER', 'DEALER', 'ADMIN'], 'logo' => true],
        'business-cover' => ['folder' => 'businesses/covers', 'roles' => ['BUSINESS_OWNER', 'DEALER', 'ADMIN']],
        'site-slider' => ['folder' => 'businesses/slider', 'roles' => ['BUSINESS_OWNER', 'DEALER', 'ADMIN']],
        'site-gallery' => ['folder' => 'businesses/gallery', 'roles' => ['BUSINESS_OWNER', 'DEALER', 'ADMIN']],
        'products' => ['folder' => 'products', 'roles' => ['BUSINESS_OWNER', 'DEALER', 'ADMIN']],
        // Any signed-in role can post a classified listing — sellers aren't
        // just business owners here.
        'classifieds' => ['folder' => 'classifieds', 'roles' => ['CUSTOMER', 'BUSINESS_OWNER', 'DEALER', 'ADMIN']],
        'categories' => ['folder' => 'categories', 'roles' => ['ADMIN']],
        // Background images of the digital-visiting-card templates.
        'card-backgrounds' => ['folder' => 'cards/backgrounds', 'roles' => ['ADMIN']],
        // A business's own card artwork, with actions placed on it (ImageCard).
        'card-images' => ['folder' => 'cards/images', 'roles' => ['BUSINESS_OWNER', 'DEALER', 'ADMIN']],
        // A logo uploaded onto a card's logo box.
        'card-logos' => ['folder' => 'cards/logos', 'roles' => ['BUSINESS_OWNER', 'DEALER', 'ADMIN'], 'logo' => true],
        // Poster Studio itself isn't ported yet (see README), but its
        // artwork uploads need SVG + sanitization once it is, so that
        // path is ready ahead of the rest of the module.
        'posters' => ['folder' => 'posters', 'roles' => ['ADMIN'], 'allowSvg' => true],
    ];

    private const MAX_RASTER_BYTES = 5 * 1024 * 1024;

    // Raw upload ceiling, before optimization — generous enough for an
    // un-shrunk phone photo (typically 3-15MB) to make it through to
    // ImageOptimizer, which is what actually gets it under MAX_RASTER_BYTES.
    private const MAX_RASTER_INPUT_BYTES = 20 * 1024 * 1024;

    private const MAX_SVG_BYTES = 2 * 1024 * 1024;

    private const MIME_EXTENSIONS = [
        'image/png' => 'png',
        'image/jpeg' => 'jpg',
        'image/gif' => 'gif',
        'image/webp' => 'webp',
    ];

    public function image(Request $request)
    {
        $actor = $request->attributes->get('auth');

        $data = $request->validate([
            'purpose' => ['required', 'string', 'in:'.implode(',', array_keys(self::PURPOSES))],
            // Logos only: true removes the background and redraws the logo in high quality with AI (off unless asked).
            'removeBackground' => ['sometimes', 'boolean'],
        ]);
        $backgroundRemoved = false;
        $method = null;
        $purpose = self::PURPOSES[$data['purpose']];
        $allowSvg = ! empty($purpose['allowSvg']);

        if (! in_array($actor['role'], $purpose['roles'], true)) {
            throw ApiException::forbidden('You cannot upload this kind of image');
        }

        $file = $request->file('file');
        if (! $file || ! $file->isValid()) {
            throw ApiException::badRequest('No file was uploaded');
        }

        [$extension, $mime] = self::detectType($file, $allowSvg);

        if ($extension === 'svg') {
            if ($file->getSize() > self::MAX_SVG_BYTES) {
                throw ApiException::badRequest('That file is larger than 2MB');
            }
            $sanitized = SvgSanitizer::sanitize(file_get_contents($file->getRealPath()));
            $contents = $sanitized['svg'];
        } else {
            // A generous ceiling on the raw upload, checked before it's read
            // into memory at all — well above what any real photo needs,
            // just to rule out something absurd before optimizing it.
            if ($file->getSize() > self::MAX_RASTER_INPUT_BYTES) {
                throw ApiException::badRequest('That file is larger than 20MB');
            }
            $contents = file_get_contents($file->getRealPath());
            $logo = null;
            if (! empty($purpose['logo'])) {
                // The AI redraw can take a while.
                @set_time_limit(150);
                $logo = LogoCleaner::clean($contents, $extension, $request->boolean('removeBackground', false));
            }
            if ($logo) {
                ['contents' => $contents, 'extension' => $extension, 'mime' => $mime, 'backgroundRemoved' => $backgroundRemoved, 'method' => $method] = $logo;
            }
            // Downscales anything wider than needed for display and
            // converts it to WebP — a typical phone photo shrinks by
            // 70-90% with no visible quality loss. Falls back to a
            // same-format re-encode, and finally the original bytes
            // untouched, if GD can't process it for any reason.
            if (! $logo) {
                $optimized = ImageOptimizer::optimize($contents, $extension);
                $contents = $optimized['contents'];
                if ($optimized['extension'] !== $extension) {
                    $extension = $optimized['extension'];
                    $mime = 'image/webp';
                }
            }
            if (strlen($contents) > self::MAX_RASTER_BYTES) {
                throw ApiException::badRequest('That file is larger than 5MB, even after compression');
            }
        }

        $path = $purpose['folder'].'/'.Str::uuid().'.'.$extension;

        try {
            Storage::disk('spaces')->put($path, $contents, ['visibility' => 'public', 'ContentType' => $mime]);
        } catch (Throwable $e) {
            // The visitor gets a generic message; the log keeps the real
            // cause (bad key, wrong region, SSL, missing package…).
            report($e);
            throw new ApiException(500, 'INTERNAL_ERROR', "Could not upload that file \u{2014} check the server's DigitalOcean Spaces configuration");
        }

        // method (logos): "ai" redrawn by AI, "basic" cleaned without AI, "none" background kept.
        return ApiResponse::ok(['url' => Storage::disk('spaces')->url($path), 'backgroundRemoved' => $backgroundRemoved, 'method' => $method]);
    }

    // Videos for the website's top slider (MP4 or WebM), stored as they are.
    private const MAX_VIDEO_BYTES = 30 * 1024 * 1024;

    private const VIDEO_EXTENSIONS = ['video/mp4' => 'mp4', 'video/webm' => 'webm'];

    public function video(Request $request)
    {
        $actor = $request->attributes->get('auth');
        if (! in_array($actor['role'], self::PURPOSES['site-slider']['roles'], true)) {
            throw ApiException::forbidden('You cannot upload videos');
        }
        $file = $request->file('file');
        if (! $file || ! $file->isValid()) {
            throw ApiException::badRequest('No video was uploaded — it may be larger than the server accepts');
        }
        // Sniffed from the file's bytes, not the name the browser sent.
        $extension = self::VIDEO_EXTENSIONS[$file->getMimeType()] ?? null;
        if (! $extension) {
            throw ApiException::badRequest('That file is not an MP4 or WebM video');
        }
        if ($file->getSize() > self::MAX_VIDEO_BYTES) {
            throw ApiException::badRequest('That video is larger than 30MB. Try a shorter or smaller one.');
        }

        $path = 'businesses/slider-videos/'.Str::uuid().'.'.$extension;
        try {
            Storage::disk('spaces')->putFileAs(dirname($path), $file, basename($path), ['visibility' => 'public', 'ContentType' => $file->getMimeType()]);
        } catch (Throwable $e) {
            report($e);
            throw new ApiException(500, 'INTERNAL_ERROR', "Could not upload that video \u{2014} check the server's DigitalOcean Spaces configuration");
        }

        return ApiResponse::ok(['url' => Storage::disk('spaces')->url($path)]);
    }

    /**
     * @return array{0: string, 1: string} the file extension to store under, and its mime type
     */
    private static function detectType(UploadedFile $file, bool $allowSvg): array
    {
        // Sniffed from the file's actual bytes (fileinfo), not the
        // client-supplied header — getClientMimeType() is the untrusted one.
        $mime = $file->getMimeType();
        if (isset(self::MIME_EXTENSIONS[$mime])) {
            return [self::MIME_EXTENSIONS[$mime], $mime];
        }

        if ($allowSvg) {
            // XML has no magic number, so sniffing can only narrow things
            // down to "looks like markup" — SvgSanitizer::sanitize() is what
            // actually judges whether it is a valid, safe SVG.
            $head = ltrim((string) file_get_contents($file->getRealPath(), false, null, 0, 4096));
            if ($head !== '' && $head[0] === '<' && preg_match('/<svg[\s>]/i', $head)) {
                return ['svg', 'image/svg+xml'];
            }
        }

        throw ApiException::badRequest($allowSvg
            ? 'That file is not a PNG, JPEG, GIF, WebP or SVG image'
            : 'That file is not a PNG, JPEG, GIF or WebP image');
    }
}
