<?php

namespace App\Support;

use Illuminate\Support\Facades\Storage;

/**
 * MediaStorage — أداة موحدة لحذف الصور والملفات المرفوعة من القرص بأمان.
 *
 * - الصور العامة (المنتجات، الفئات، المجموعات، البنر): disk 'public' (تحت /storage/...).
 * - إثباتات الدفع الخاصة: disk 'local' (تحت proofs/...).
 * - ترفض أي مسار خارج النطاق أو يحتوي على path traversal.
 */
final class MediaStorage
{
    private const PUBLIC_PREFIXES = ['products/', 'categories/', 'collections/', 'banners/'];

    /**
     * حذف ملف صورة من التخزين العام (disk 'public') إذا كان مسارًا محليًا مرفوعًا.
     * يتجاهل الروابط الخارجية (https://...) والصور الثابتة (/images/...) و data-URLs.
     */
    public static function deletePublicImage(?string $urlOrPath): bool
    {
        $relative = self::extractPublicRelativePath($urlOrPath);
        if ($relative === null) {
            return false;
        }

        if (Storage::disk('public')->exists($relative)) {
            return Storage::disk('public')->delete($relative);
        }

        return false;
    }

    /**
     * حذف صورة قديمة عند التعديل فقط إذا تغيرت عن القيمة الجديدة.
     */
    public static function deleteReplacedPublicImage(?string $oldUrlOrPath, ?string $newUrlOrPath): bool
    {
        $oldRelative = self::extractPublicRelativePath($oldUrlOrPath);
        if ($oldRelative === null) {
            return false;
        }

        $newRelative = self::extractPublicRelativePath($newUrlOrPath);
        if ($oldRelative === $newRelative) {
            return false;
        }

        if (Storage::disk('public')->exists($oldRelative)) {
            return Storage::disk('public')->delete($oldRelative);
        }

        return false;
    }

    /**
     * حذف ملف إثبات دفع خاص من disk 'local' (تحت proofs/ فقط).
     */
    public static function deletePrivateProof(?string $proofPath): bool
    {
        if ($proofPath === null) {
            return false;
        }

        $path = trim(str_replace('\\', '/', $proofPath));
        if ($path === '' || str_contains($path, '..') || str_starts_with($path, '/')) {
            return false;
        }

        if (! str_starts_with($path, 'proofs/')) {
            return false;
        }

        if (Storage::disk('local')->exists($path)) {
            return Storage::disk('local')->delete($path);
        }

        return false;
    }

    private static function extractPublicRelativePath(?string $urlOrPath): ?string
    {
        if ($urlOrPath === null) {
            return null;
        }

        $trimmed = trim($urlOrPath);
        if ($trimmed === '' || str_starts_with($trimmed, 'data:')) {
            return null;
        }

        // استخراج المسار من URL كامل إن وُجد (مثل http://localhost/storage/products/x.jpg)
        $path = $trimmed;
        if (str_starts_with($trimmed, 'http://') || str_starts_with($trimmed, 'https://')) {
            $parsedPath = parse_url($trimmed, PHP_URL_PATH);
            $path = is_string($parsedPath) ? $parsedPath : '';
        }

        $path = str_replace('\\', '/', $path);
        if ($path === '' || str_contains($path, '..')) {
            return null;
        }

        $relative = null;
        $storagePos = strpos($path, '/storage/');
        if ($storagePos !== false) {
            $relative = substr($path, $storagePos + strlen('/storage/'));
        } else {
            $ltrimmed = ltrim($path, '/');
            foreach (self::PUBLIC_PREFIXES as $prefix) {
                if (str_starts_with($ltrimmed, $prefix)) {
                    $relative = $ltrimmed;
                    break;
                }
            }
        }

        if ($relative === null || $relative === '' || str_contains($relative, '..')) {
            return null;
        }

        return $relative;
    }
}
