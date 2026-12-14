import { NextRequest } from 'next/server';
import { describe, it, vi, expect, beforeEach } from 'vitest';
import { GET, PATCH } from './route';
const { requireAdmin, rpc, from } = vi.hoisted(() => ({ requireAdmin: vi.fn(), rpc: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/admin-auth', () => ({
  requireAdmin,
  getAdminDatabase: () => ({ rpc, from }),
  adminErrorResponse: () => new Response(null, { status: 403 }),
}));
const body = { id: '00000000-0000-4000-8000-000000000022', expected: 'PAID', next: 'PRINTING' };
const request = (payload: unknown) =>
  new NextRequest('https://example.org/api/admin/orders', { method: 'PATCH', body: JSON.stringify(payload) });
describe('fulfillment API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdmin.mockResolvedValue({ userId: 'operator' });
    rpc.mockResolvedValue({ error: null });
  });
  it('checks the session for both listing and updating orders', async () => {
    requireAdmin.mockRejectedValue(Error('forbidden'));
    expect((await GET(new NextRequest('https://example.org/api/admin/orders'))).status).toBe(403);
    expect((await PATCH(request(body))).status).toBe(403);
    expect(requireAdmin).toHaveBeenCalledTimes(2);
    for (const call of requireAdmin.mock.calls) expect(call[1]).toBe('manage_orders');
    expect(rpc).not.toHaveBeenCalled();
  });
  it('cannot set payment state or override the operator', async () => {
    for (const fields of [{ next: 'PAID' }, { payment_status: 'PAID' }, { p_actor: 'other' }])
      expect((await PATCH(request({ ...body, ...fields }))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
  it('uses the verified actor and reports concurrency conflicts', async () => {
    expect((await PATCH(request(body))).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('admin_advance_order', {
      p_actor: 'operator',
      p_id: body.id,
      p_expected: 'PAID',
      p_next: 'PRINTING',
      p_tracking: null,
    });
    rpc.mockResolvedValueOnce({ error: { code: 'P0001', message: 'stale order' } });
    expect((await PATCH(request(body))).status).toBe(409);
  });
});

it.each([
  ['new', ['PAID']],
  ['printing', ['PRINTING', 'PROCESSING']],
  ['ready', ['READY_TO_SHIP']],
  ['shipped', ['SHIPPED']],
])('limits the %s filter to active paid orders', async (bucket, stages) => {
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue({ data: [], count: 0 }),
  };
  requireAdmin.mockResolvedValue({ userId: 'operator' });
  from.mockReturnValue(query);
  const response = await GET(new NextRequest('https://example.org/api/admin/orders?bucket=' + bucket));
  expect(response.status).toBe(200);
  expect(query.eq).toHaveBeenCalledWith('bucket', 'active');
  expect(query.in).toHaveBeenCalledWith('status', stages);
});
