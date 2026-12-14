'use client';
import { useEffect, useState } from 'react';
import { label } from '@/lib/order-label';

type Order = {
  id: string;
  order_number: string;
  guest_email: string;
  status: string;
  payment_status: string;
  bucket: string;
  created_at: string;
  paid_at: string;
  shipping_address: Record<string, string>;
  items: Array<{
    sku: string;
    product_name: string;
    quantity: number;
    item_total: number;
    custom_text?: string;
    custom_notes?: string;
  }>;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  tax_amount: number;
  total_amount: number;
  refunded_amount: number;
  currency: string;
  tracking_number?: string;
  history?: { operator: string; date: string; status: string }[];
};
const steps: Record<string, string> = {
  PAID: 'PRINTING',
  PROCESSING: 'PRINTING',
  PRINTING: 'READY_TO_SHIP',
  READY_TO_SHIP: 'SHIPPED',
  SHIPPED: 'DELIVERED',
};
const filters = {
  active: 'Por completar',
  new: 'Pagadas por imprimir',
  printing: 'En producción',
  ready: 'Listas para enviar',
  shipped: 'Enviadas',
  waiting: 'Sin cobrar',
  review: 'Revisar y reembolsos',
  done: 'Entregadas',
  closed: 'Canceladas o fallidas',
  all: 'Todas',
};
const money = (n: number) => '$' + Number(n || 0).toFixed(2);
const date = (d: string) => new Date(d).toLocaleString('es-PR', { timeZone: 'America/Puerto_Rico' });
const input = 'rounded-xl border border-slate-600 bg-brand-dark px-3 py-2 max-w-full';
const button = 'rounded-xl bg-brand-cyan px-4 py-2 font-bold text-slate-950 disabled:opacity-50';
export function Orders({ refresh, changed }: { refresh: number; changed: () => void }) {
  const [bucket, filter] = useState('active'),
    [search, find] = useState(''),
    [page, go] = useState(0),
    [version, reload] = useState(0);
  const [drafts, saveDrafts] = useState<Record<string, string>>({});
  const [result, set] = useState<{ orders: Order[]; count: number } | null>(null),
    [error, fail] = useState(''),
    [notice, say] = useState(''),
    [busy, lock] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    set(null);
    fail('');
    const params = new URLSearchParams({ page: String(page), bucket, search });
    fetch('/api/admin/orders?' + params, { cache: 'no-store', signal: controller.signal })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw Error(data.error);
        if (controller.signal.aborted) return;
        if (!data.orders.length && page > 0) go(page - 1);
        else set(data);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          fail('No se pudieron consultar las órdenes. Revisa la búsqueda y vuelve a intentar.');
      });
    return () => controller.abort();
  }, [bucket, page, search, version, refresh]);
  async function advance(order: Order, next: string, tracking: string) {
    if (busy || !confirm(order.order_number + ' · ¿Confirmar el cambio a «' + label(next) + '»? ' + tracking)) return;
    lock(true);
    fail('');
    say('');
    try {
      const r = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: order.id, expected: order.status, next, tracking }),
      });
      if (!r.ok) {
        fail((await r.json()).error || 'Verifica el estado de la orden antes de continuar.');
        return;
      }
      say(order.order_number + ' · ' + label(next));
      saveDrafts((current) => ({ ...current, [order.id]: '' }));
      reload((v) => v + 1);
      changed();
    } catch {
      fail('Respuesta interrumpida. Actualiza para verificar el estado antes de repetir.');
    } finally {
      lock(false);
    }
  }
  return (
    <section className="space-y-4 text-sm">
      <h2 className="text-xl font-bold">Órdenes de Stripe · Producción</h2>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          find(String(new FormData(e.currentTarget).get('search')).trim());
          go(0);
          reload((v) => v + 1);
        }}
      >
        <select
          aria-label="Grupo de órdenes"
          disabled={busy}
          className={input}
          value={bucket}
          onChange={(e) => {
            filter(e.target.value);
            go(0);
            say('');
          }}
        >
          {Object.entries(filters).map(([v, l]) => (
            <option value={v} key={v}>
              {l}
            </option>
          ))}
        </select>
        <input
          className={input + ' flex-1 min-w-0 basis-64'}
          aria-label="Buscar orden"
          maxLength={100}
          name="search"
          placeholder="Número, correo o rastreo"
        />
        <button className={button} disabled={busy}>
          Buscar
        </button>
      </form>
      {notice && (
        <p role="status" className="text-brand-cyan">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="sticky top-20 z-10 rounded-xl bg-red-950 p-3">
          {error} <button onClick={() => reload((v) => v + 1)}>Actualizar lista</button>
        </p>
      )}
      {!result && !error && <p>Consultando órdenes…</p>}
      {result && (
        <p>{result.count ? result.count + ' órdenes · Página ' + (page + 1) : 'Sin órdenes en este grupo.'}</p>
      )}
      {result?.orders.map((o) => {
        const a = o.shipping_address || {},
          next = steps[o.status],
          link = 'https://tools.usps.com/go/TrackConfirmAction?tLabels=' + encodeURIComponent(o.tracking_number || '');
        return (
          <details key={o.id} className="rounded-2xl border border-brand-dark-border bg-brand-dark-card p-4">
            <summary className="cursor-pointer">
              <b className="text-brand-cyan">{o.order_number}</b> · {label(o.status)} · {money(o.total_amount)}{' '}
              {o.currency} · {date(o.created_at)} · {a.full_name}
            </summary>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              <div className="space-y-3">
                <p>
                  Pago · {label(o.payment_status)} {o.paid_at && date(o.paid_at)}
                </p>
                {o.items?.map((item, i) => (
                  <div key={i} className="whitespace-pre-wrap rounded-xl bg-brand-dark p-3">
                    <b>
                      {item.quantity} × {item.product_name}
                    </b>{' '}
                    · {item.sku} · {money(item.item_total)}
                    {item.custom_text && <p>Texto · {item.custom_text}</p>}
                    {item.custom_notes && <p>Notas · {item.custom_notes}</p>}
                  </div>
                ))}
                <p>
                  Subtotal {money(o.subtotal)} · Descuento {money(o.discount)} · Envío {money(o.shipping_cost)} ·
                  Impuesto {money(o.tax_amount)} · Reembolso {money(o.refunded_amount)}
                </p>
              </div>
              <div className="space-y-3">
                <p>
                  {a.full_name} · {a.phone}
                  <br />
                  {o.guest_email}
                  <br />
                  {a.street_line1} {a.street_line2}
                  <br />
                  {a.city} {a.state} {a.zip_code} {a.country}
                </p>
                {o.tracking_number && (
                  <a target="_blank" rel="noreferrer" className="block text-brand-cyan" href={link}>
                    USPS · {o.tracking_number}
                  </a>
                )}
                <a
                  className="block underline"
                  href={
                    'mailto:' +
                    encodeURIComponent(o.guest_email) +
                    '?subject=' +
                    encodeURIComponent('MY3DPR · ' + o.order_number) +
                    '&body=' +
                    encodeURIComponent(
                      'Estado de tu orden · ' + label(o.status) + (o.tracking_number ? ' · USPS ' + link : ''),
                    )
                  }
                >
                  Preparar correo al cliente
                </a>
                {o.history?.map((h) => (
                  <p key={h.status}>
                    {date(h.date)} · {label(h.status)} · {h.operator}
                  </p>
                ))}
                {o.bucket === 'active' && next ? (
                  <form
                    className="space-y-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void advance(
                        o,
                        next,
                        String(new FormData(e.currentTarget).get('tracking') || '')
                          .replace(/\s/g, '')
                          .toUpperCase(),
                      );
                    }}
                  >
                    {next === 'SHIPPED' && (
                      <label className="block">
                        Rastreo USPS · Confirma que entregaste el paquete al correo
                        <input
                          required
                          name="tracking"
                          value={drafts[o.id] ?? ''}
                          onChange={(event) => saveDrafts({ ...drafts, [o.id]: event.target.value })}
                          className={input + ' block w-full'}
                          pattern="[0-9 ]{20,42}|[a-zA-Z]{2}[0-9]{9}[uU][sS]"
                          title="20 a 34 dígitos o dos letras, nueve dígitos y US"
                        />
                      </label>
                    )}
                    {next === 'DELIVERED' && <p>Verifica la entrega en USPS antes de confirmar.</p>}
                    <button disabled={busy} className={button}>
                      Marcar como {label(next).toLowerCase()}
                    </button>
                  </form>
                ) : (
                  o.bucket !== 'done' && (
                    <p className="text-brand-orange">Despacho bloqueado. Revisa el pago y el estado en Stripe.</p>
                  )
                )}
              </div>
            </div>
          </details>
        );
      })}
      <div className="flex gap-4">
        {page > 0 && (
          <button disabled={busy} onClick={() => go(page - 1)}>
            Anterior
          </button>
        )}
        {result && result.count > (page + 1) * 20 && (
          <button disabled={busy} onClick={() => go(page + 1)}>
            Siguiente
          </button>
        )}
      </div>
    </section>
  );
}
