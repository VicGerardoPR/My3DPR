import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/admin/quotes/[id]/photo/route';
import { digest, validatePhoto } from './quote-photo-server';
import { pendingPhoto, fileHash, maxPhotoSize } from './quote-photo';
vi.mock('server-only', () => ({}));
const { requireAdmin, getAdminDatabase } = vi.hoisted(() => ({ requireAdmin: vi.fn(), getAdminDatabase: vi.fn() }));
vi.mock('./admin-auth', () => ({
  requireAdmin,
  getAdminDatabase,
  adminErrorResponse: () => new Response(null, { status: 403 }),
}));
const bytes = readFileSync('public/images/dragon.jpg');
const input = pendingPhoto.parse({
  name: 'dragón.jpg',
  size: bytes.length,
  type: 'image/jpeg',
  key: crypto.randomUUID(),
  sha256: digest(bytes),
});
const ctx = { params: Promise.resolve({ id: crypto.randomUUID() }) };
describe('private quote originals', () => {
  it('compares the browser digest with the uploaded JPEG without rewriting the file', async () => {
    expect(await fileHash(new Blob([new Uint8Array(bytes)]))).toBe(input.sha256);
    expect(await validatePhoto(bytes, input)).toEqual({ ...input, width: 1024, height: 1024 });
  });
  it('rejects altered bytes, forged formats, oversize and path-like keys', async () => {
    await expect(validatePhoto(bytes, { ...input, sha256: '0'.repeat(64) })).rejects.toThrow();
    await expect(validatePhoto(bytes, { ...input, type: 'image/png' })).rejects.toThrow();
    const fake = Buffer.from('not an image');
    await expect(validatePhoto(fake, { ...input, size: fake.length, sha256: digest(fake) })).rejects.toThrow();
    expect(pendingPhoto.safeParse({ ...input, key: '../wrong' }).success).toBe(false);
    expect(pendingPhoto.safeParse({ ...input, size: maxPhotoSize + 1 }).success).toBe(false);
  });
  it('requires quote privileges before touching storage', async () => {
    requireAdmin.mockRejectedValueOnce(Error());
    const r = await GET(new NextRequest('https://example.org/photo'), ctx);
    expect(r.status).toBe(403);
    expect(requireAdmin).toHaveBeenCalledWith(expect.anything(), 'manage_quotes');
    expect(getAdminDatabase).not.toHaveBeenCalled();
  });
  it('streams the stored bytes for download and offers an inline preview', async () => {
    const download = vi.fn().mockResolvedValue({ data: new Blob([new Uint8Array(bytes)]) });
    const db = {
      from: () => ({
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: { files: [{ ...input, width: 1024, height: 1024 }] } }) }),
        }),
      }),
      storage: { from: () => ({ download }) },
    };
    getAdminDatabase.mockReturnValue(db);
    const response = await GET(new NextRequest('https://example.org/photo'), ctx);
    expect(response.headers.get('Content-Disposition')).toBe('attachment');
    expect(Buffer.from(await response.arrayBuffer()).equals(bytes)).toBe(true);
    expect(download).toHaveBeenCalledWith('originals/' + input.key);
    const preview = await GET(new NextRequest('https://example.org/photo?preview=1'), ctx);
    expect(preview.status).toBe(200);
    expect(preview.headers.get('Content-Disposition')).toBe('inline');
    expect(Buffer.from(await preview.arrayBuffer()).equals(bytes)).toBe(true);
  });
});
