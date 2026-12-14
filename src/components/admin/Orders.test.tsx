// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Orders } from './Orders';
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('takes a paid order through shipment to delivery without dropping its tracking number', async () => {
  const order = {
    id: 'abc',
    order_number: 'MY3D-QA',
    status: 'PAID',
    bucket: 'active',
    payment_status: 'PAID',
    items: [{ quantity: 2, product_name: 'Test', custom_text: 'QA Only', sku: 'ABC', item_total: 5 }],
    guest_email: 'x@example.org',
    shipping_address: { full_name: 'Test' },
    created_at: new Date().toISOString(),
    tracking_number: '',
  };
  const changed = vi.fn();
  vi.stubGlobal(
    'confirm',
    vi.fn(() => true),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (init.method === 'PATCH') {
        const { expected, next, tracking } = JSON.parse(String(init.body));
        expect(expected).toBe(order.status);
        order.status = next;
        if (tracking) order.tracking_number = tracking;
        if (next === 'DELIVERED') order.bucket = 'done';
      }
      return { ok: true, json: async () => ({ orders: [{ ...order }], count: 1 }) };
    }),
  );
  render(<Orders refresh={1} changed={changed} />);
  await screen.findByText(/Texto · QA Only/);
  for (const name of ['en impresión', 'lista para enviar', 'enviada', 'entregada']) {
    const action = await screen.findByRole('button', { name: 'Marcar como ' + name });
    if (name === 'enviada') {
      const field = screen.getByLabelText(/Rastreo USPS/) as HTMLInputElement;
      expect(field.checkValidity()).toBe(false);
      fireEvent.change(field, { target: { value: '9400 0000 0000 0000 0000 00' } });
      expect(field.checkValidity()).toBe(true);
    }
    fireEvent.click(action);
  }
  await waitFor(() => expect(changed).toHaveBeenCalledTimes(4));
  expect(order.status).toBe('DELIVERED');
  expect(order.tracking_number).toBe('9400000000000000000000');
  expect((await screen.findByText(/USPS · 940/)).getAttribute('href')).toContain('tLabels=940');
});
