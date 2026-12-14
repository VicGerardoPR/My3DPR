import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { requireAdmin, getAdminDatabase, adminErrorResponse } from '@/lib/admin-auth';
import { photoBucket, savedPhoto } from '@/lib/quote-photo';
import { digest } from '@/lib/quote-photo-server';
import { z } from 'zod';

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request, 'manage_quotes');
    const { id } = await context.params;
    const missing = () => NextResponse.json({ error: 'Foto no disponible.' }, { status: 404 });
    if (!z.string().uuid().safeParse(id).success) return missing();
    const db = getAdminDatabase();
    const row = await db.from('custom_requests').select('files').eq('id', id).maybeSingle();
    if (row.error) throw row.error;
    const file = savedPhoto.safeParse(row.data?.files?.[0]);
    if (!file.success) return missing();
    const { data, error } = await db.storage.from(photoBucket).download('originals/' + file.data.key);
    if (error || !data) return missing();
    const bytes = Buffer.from(await data.arrayBuffer());
    if (bytes.length !== file.data.size || digest(bytes) !== file.data.sha256)
      throw Error('Photo integrity check failed');
    const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
    if (request.nextUrl.searchParams.get('preview') === '1') {
      const preview = await sharp(bytes)
        .rotate()
        .resize(900, 900, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer();
      return new Response(new Uint8Array(preview), { headers: { ...headers, 'Content-Type': 'image/jpeg' } });
    }
    return new Response(data.stream(), {
      headers: {
        ...headers,
        'Content-Type': file.data.type,
        'Content-Disposition': 'attachment',
        'X-Photo-SHA256': file.data.sha256,
      },
    });
  } catch (error) {
    return adminErrorResponse(error);
  }
}
