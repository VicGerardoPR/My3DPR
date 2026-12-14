import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { adminErrorResponse, getAdminDatabase, requireAdmin } from '@/lib/admin-auth';

const filters = z.object({
  bucket: z
    .enum(['active', 'new', 'printing', 'ready', 'shipped', 'done', 'waiting', 'review', 'closed', 'all'])
    .default('active'),
  page: z.coerce.number().int().min(0).max(100000).default(0),
  search: z
    .string()
    .trim()
    .max(100)
    .regex(/^[\p{L}\d @.+_-]*$/u)
    .default(''),
});
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request, 'manage_orders');
    const parsed = filters.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) return NextResponse.json({ error: 'Busca por número, correo o rastreo.' }, { status: 400 });
    const { bucket, page, search } = parsed.data;
    let query = getAdminDatabase().from('fulfillment_queue').select('*', { count: 'exact' });
    const stages: Record<string, string[]> = {
      new: ['PAID'],
      printing: ['PRINTING', 'PROCESSING'],
      ready: ['READY_TO_SHIP'],
      shipped: ['SHIPPED'],
    };
    if (stages[bucket]) query = query.eq('bucket', 'active').in('status', stages[bucket]);
    else if (bucket !== 'all') query = query.eq('bucket', bucket);
    if (search)
      query = query.or(
        ['order_number', 'guest_email', 'tracking_number'].map((key) => key + '.ilike."*' + search + '*"').join(','),
      );
    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .order('id')
      .range(page * 20, page * 20 + 19);
    if (error) throw error;
    return NextResponse.json({ orders: data, count }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return adminErrorResponse(error);
  }
}
const step = z
  .object({
    id: z.string().uuid(),
    expected: z.enum(['PAID', 'PROCESSING', 'PRINTING', 'READY_TO_SHIP', 'SHIPPED']),
    next: z.enum(['PRINTING', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED']),
    tracking: z.string().max(34).optional(),
  })
  .strict();
export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireAdmin(request, 'manage_orders');
    const parsed = step.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Revisa los datos de la orden.' }, { status: 400 });
    const { id, expected, next, tracking } = parsed.data;
    const { error } = await getAdminDatabase().rpc('admin_advance_order', {
      p_actor: admin.userId,
      p_id: id,
      p_expected: expected,
      p_next: next,
      p_tracking: tracking || null,
    });
    if (error) {
      if (error.code === '23505' || error.message === 'invalid tracking')
        return NextResponse.json({ error: 'Número de rastreo inválido o utilizado.' }, { status: 409 });
      if (error.code === 'P0001')
        return NextResponse.json(
          { error: 'Verifica el pago y el estado actual. Actualiza la lista antes de continuar.' },
          { status: 409 },
        );
      throw error;
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return adminErrorResponse(error);
  }
}
