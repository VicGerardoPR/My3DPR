import Stripe from 'stripe';
import { describe, expect, it, vi } from 'vitest';
import { constructStripeEvent } from './payment-server';

vi.mock('server-only', () => ({}));

describe('Stripe notification mode', () => {
  const config = { environment: 'live' as const, secretKey: 'sk_live_example', webhookSecret: 'whsec_fixture' };
  it.each([true, false])('checks livemode=%s after validating the signature', (livemode) => {
    const payload = JSON.stringify({ id: 'evt_fixture', type: 'checkout.session.completed', livemode });
    const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: config.webhookSecret });
    const verify = () => constructStripeEvent(payload, signature, config);
    if (livemode) expect(verify().id).toBe('evt_fixture');
    else expect(verify).toThrow(/mode mismatch/);
    expect(() => constructStripeEvent(payload + ' ', signature, config)).toThrow();
  });
});
