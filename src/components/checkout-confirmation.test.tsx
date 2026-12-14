// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import CheckoutSuccessPage from '@/app/[lang]/checkout/success/page';
import { CartProvider } from '@/lib/cart-store';

const query = new URLSearchParams('provider=stripe&checkout_id=cs_fixture&status_token=fixture');
vi.mock('next/navigation', () => ({ useSearchParams: () => query }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('checks status once even when a confirmed payment clears the cart', async () => {
  const fetchStatus = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ paid: true }) })
    .mockRejectedValue(new Error('unexpected repeated verification'));
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() });
  vi.stubGlobal('fetch', fetchStatus);
  await act(async () => { render(<Suspense><CartProvider><CheckoutSuccessPage params={Promise.resolve({ lang: 'en' })} /></CartProvider></Suspense>); });
  await screen.findByText('Payment confirmed');
  expect(fetchStatus).toHaveBeenCalledTimes(1);
});
