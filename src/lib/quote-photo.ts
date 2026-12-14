import { z } from 'zod';

export const photoBucket = 'quote-photos';
export const maxPhotoSize = 20 * 1024 * 1024;
export const photoTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const photoSpec = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .regex(/^[^/\\\x00-\x1f\x7f]+$/),
  type: z.enum(photoTypes),
  size: z.number().int().min(1).max(maxPhotoSize),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});
export const pendingPhoto = photoSpec.extend({ key: z.string().uuid() }).strict();
export const savedPhoto = pendingPhoto.extend({ width: z.number().positive(), height: z.number().positive() });
export type SavedPhoto = z.infer<typeof savedPhoto>;

export async function fileHash(file: Blob) {
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}
