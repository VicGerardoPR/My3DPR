import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { deliverOrderAlert } from './order-alerts';
vi.mock('server-only', () => ({}));
const mockOrder = {
  id: 'abc',
  order_number: 'MY3D-QA',
  total_amount: 12.98,
  shipping_cost: 4.99,
  tax_amount: 0,
  currency: 'USD',
  attempt: 1,
  guest_email: 'private@example.com',
  shipping_address: { phone: '555-1234' },
  items: [{ quantity: 1, product_name: 'Marco', item_total: 7.99, custom_notes: 'sensitive' }],
};
function setup(status = 200) {
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('RESEND_API_KEY', 'fake');
  vi.stubEnv('ADMIN_NOTIFICATION_EMAIL', 'admin@example.org');
  const send = vi.fn().mockResolvedValue({ ok: status === 200, status, json: async () => ({ id: 'msg' }) });
  vi.stubGlobal('fetch', send);
  const chain = {
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ error: null }),
  };
  const update = vi.fn(() => chain);
  const rpc = vi
    .fn()
    .mockResolvedValueOnce({ data: [mockOrder] })
    .mockResolvedValue({ data: [] });
  return { send, update, rpc, db: { rpc, from: () => ({ update }) } as unknown as SupabaseClient };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
describe('paid order alerts', () => {
  it('sends only the approved fields to the configured destination once', async () => {
    const { db, send, update } = setup();
    expect(await deliverOrderAlert(db, 'abc')).toBe('accepted');
    expect(await deliverOrderAlert(db, 'abc')).toBe('idle');
    expect(send).toHaveBeenCalledTimes(1);
    const options = send.mock.calls[0][1];
    const mail = JSON.parse(options.body);
    expect(mail.to).toEqual(['admin@example.org']);
    expect(mail.text).toContain('1 × Marco · $7.99');
    expect(mail.text).toContain('$12.98 USD');
    expect(mail.text).toContain('MY3D-QA');
    expect(mail.text).toContain('https://www.my3dpr.site/es/admin');
    expect(options.body).not.toMatch(/private@|555-1234|sensitive/);
    expect(options.headers['Idempotency-Key']).toBe('my3dpr-paid-abc');
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ message_id: 'msg' }));
  });
  it('does not run outside production', async () => {
    const { db, rpc, send } = setup();
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(await deliverOrderAlert(db, 'abc')).toBe('idle');
    expect(rpc).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
  it('leaves rejected notifications retryable and does not throw back into payment confirmation', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { db, update } = setup(429);
    expect(await deliverOrderAlert(db, null)).toBe('failed');
    expect(update).toHaveBeenCalledWith({ last_error: 'Resend HTTP 429' });
  });
});
