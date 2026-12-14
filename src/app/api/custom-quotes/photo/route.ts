import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomUUID } from 'node:crypto';
import { photoBucket, photoSpec } from '@/lib/quote-photo';
import { getAdminDatabase } from '@/lib/admin-auth';
import { consumeCheckoutRateLimit } from '@/lib/payment-db';

export async function POST(request: NextRequest) {
  const input = photoSpec.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return NextResponse.json({ error: 'Usa una foto JPG, PNG o WebP de hasta 20 MB.' }, { status: 400 });
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const hash = createHash('sha256').update(ip).digest('hex');
  try {
    if (!(await consumeCheckoutRateLimit('quote-photo:' + hash, 6, 600)))
      return NextResponse.json({ error: 'Espera unos minutos antes de subir otra foto.' }, { status: 429 });
    const key = randomUUID(),
      path = 'incoming/' + key;
    const { data, error } = await getAdminDatabase()
      .storage.from(photoBucket)
      .createSignedUploadUrl(path, { upsert: false });
    if (error || !data) throw Error('Signing failed');
    return NextResponse.json({ key, token: data.token }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'No se pudo iniciar la carga de la foto. Intenta nuevamente.' }, { status: 503 });
  }
}
