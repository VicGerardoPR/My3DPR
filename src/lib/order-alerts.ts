import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

type Alert = {
  id: string;
  order_number: string;
  total_amount: number;
  currency: string;
  shipping_cost: number;
  tax_amount: number;
  items: Array<{ product_name: string; quantity: number; item_total: number }>;
  attempt: number;
};

export function orderMessage(order: Alert, recipient: string) {
  const amount = (n: number) => '$' + Number(n).toFixed(2);
  const products = order.items.map(
    (item) => item.quantity + ' × ' + item.product_name.replace(/\s+/g, ' ').trim() + ' · ' + amount(item.item_total),
  );
  return {
    from: 'MY3D.PR <ordenes@avisos.my3dpr.site>',
    to: [recipient],
    subject: 'MY3D.PR · Orden pagada ' + order.order_number + ' · ' + amount(order.total_amount),
    text: [
      'Pago confirmado por Stripe · ' + order.order_number,
      '',
      ...products,
      '',
      'Envío USPS · ' + amount(order.shipping_cost),
      'Impuestos · ' + amount(order.tax_amount),
      'Total pagado · ' + amount(order.total_amount) + ' ' + order.currency,
      '',
      'Abre Órdenes y busca el número de orden para revisar la personalización, la dirección y el estado actual antes de fabricar.',
      'https://www.my3dpr.site/es/admin',
    ].join('\n'),
  };
}

// Called only after payment confirmation or by the authenticated reconciliation job.
// A notification failure must never undo or report failure of a completed payment.
export async function deliverOrderAlert(db: SupabaseClient, orderId: string | null) {
  if (process.env.VERCEL_ENV !== 'production') return 'idle';
  const key = process.env.RESEND_API_KEY?.trim();
  const recipient = z.string().trim().email().safeParse(process.env.ADMIN_NOTIFICATION_EMAIL);
  if (!key || !recipient.success) {
    console.error('order-alert: missing configuration');
    return 'failed';
  }
  try {
    const { data, error } = await db.rpc('claim_order_alert', { p_order: orderId });
    if (error) throw error;
    const order: Alert | undefined = data?.[0];
    if (!order) return 'idle';
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'my3dpr-paid-' + order.id,
      },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify(orderMessage(order, recipient.data)),
    });
    const id = response.ok ? (await response.json()).id : null;
    const accepted = response.ok && typeof id === 'string' && id.length > 0;
    const result = await db
      .from('order_alerts')
      .update(
        accepted
          ? { accepted_at: new Date().toISOString(), message_id: id, last_error: null }
          : { last_error: 'Resend HTTP ' + response.status },
      )
      .eq('order_id', order.id)
      .eq('attempts', order.attempt)
      .is('accepted_at', null)
      .select('order_id')
      .single();
    if (result.error || !accepted) throw new Error('Delivery pending');
    return 'accepted';
  } catch {
    console.error('order-alert: pending retry');
    return 'failed';
  }
}
