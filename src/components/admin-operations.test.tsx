// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AdminDashboard } from './admin/AdminDashboard';
import { parseProductPayload } from '@/lib/admin-product-validation';
vi.mock('next/navigation', () => ({ useRouter: () => router }));
const router = { push: vi.fn(), refresh: vi.fn() };
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const product = {
  id: 'p',
  sku: 'EX1',
  price: 10,
  name_es: 'Pieza',
  name_en: 'Part',
  status: 'MADE_TO_ORDER',
  material: 'PLA',
  description_es: 'Descripción',
  description_en: 'Details',
  is_featured: false,
  images: [],
  variants: [{ active: true }],
};
const quote = {
  id: 'q',
  request_number: 'Q123',
  customer_name: 'QA',
  project_name: 'Test',
  quantity: 1,
  budget: 50,
  status: 'SUBMITTED',
  created_at: '2026-12-01',
};
let mode = 'ok';
async function start(permissions = ['manage_orders', 'manage_quotes', 'manage_products', 'manage_admins']) {
  mode = 'ok';
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const data: Record<string, unknown> = {
        me: { admin: { id: 'demo', role: 'SUPER_ADMIN', fullName: 'Demo', permissions } },
        kpis: { salesMonth: 200, ordersActive: 0, customQuotesPending: 1 },
        products: { products: [product, { ...product, id: 'p2', name_es: 'Oculto', status: 'COMING_SOON' }] },
        quotes: { quotes: [quote, { ...quote, id: 'q2', request_number: 'Q2', budget: 90, status: 'CANCELLED' }] },
        users: { admins: [] },
        images: {
          product: { ...product, images: [{ id: 'image', url: '/test.jpg', sort_order: 1, is_primary: true }] },
        },
        q: { quote: { ...quote, status: 'QUOTED' } },
      };
      const key = url.split('/').pop()!;
      if (key === 'kpis' && mode === 'error') return { ok: false, json: async () => ({ error: 'Falló KPI' }) };
      return { ok: true, json: async () => data[key] };
    }),
  );
  render(<AdminDashboard lang="es" />);
  await screen.findByText('Resumen');
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('does not publish upcoming products or default missing costs to zero', async () => {
  await start();
  click('Productos');
  await screen.findByText('Publicados · 1 / Ocultos · 1 / Archivados · 0');
  expect(parseProductPayload({ description_es: 'Demo', price: '10', cost_price: '' }).data?.cost_price).toBe('');
  expect(parseProductPayload({ description_es: 'Demo', price: '10', cost_price: '-1' }).success).toBe(false);
});
it('keeps draft edits after gallery updates', async () => {
  await start();
  click('Productos');
  fireEvent.click(await screen.findByRole('button', { name: 'Editar Pieza' }));
  const price = document.querySelector('#product-edit-price') as HTMLInputElement;
  fireEvent.change(price, { target: { value: '12' } });
  fireEvent.submit(screen.getByRole('form', { name: 'Subir imágenes del producto' }));
  await screen.findByText('Imágenes del producto actualizadas.');
  expect(price.value).toBe('12');
  expect(screen.queryByText(/Cannot read/)).toBeNull();
  expect(screen.getByLabelText('Eliminar imagen 1')).toBeTruthy();
});
it('requires an explicit role on invite', async () => {
  await start();
  click('Administradores');
  click('Agregar persona');
  const role = document.querySelector('#admin-invite-role') as HTMLSelectElement;
  expect(role.value).toBe('');
  expect(role.validity.valueMissing).toBe(true);
});
it('does not expose business data to a specialist', async () => {
  await start(['manage_quotes']);
  expect(screen.queryByText('Órdenes')).toBeNull();
  expect(screen.queryByText('Negocio')).toBeNull();
  expect(screen.queryByText('Productos')).toBeNull();
  expect(fetch).not.toHaveBeenCalledWith('/api/admin/kpis', expect.anything());
});
it('clears stale metrics after failed refresh', async () => {
  await start();
  await screen.findByText('$200.00');
  mode = 'error';
  click('Actualizar');
  await screen.findByText('Falló KPI');
  await waitFor(() => expect(screen.queryByText('$200.00')).toBeNull());
});
