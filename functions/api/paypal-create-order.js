import { paypalBase, getAccessToken } from '../_lib/paypal.js';

const PRICE = { currency_code: 'USD', value: '0.99' };

export async function onRequestPost({ env }) {
  try {
    const accessToken = await getAccessToken(env);
    const response = await fetch(`${paypalBase(env)}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': crypto.randomUUID(),
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [{ amount: PRICE }],
      }),
    });

    if (!response.ok) {
      console.error('PayPal create-order failed', response.status, await response.text());
      return Response.json({ error: 'Could not create PayPal order' }, { status: 502 });
    }

    const order = await response.json();
    return Response.json({ id: order.id });
  } catch (err) {
    console.error('paypal-create-order error', err);
    // The reason is only a short message such as "PayPal OAuth failed with status 401"; it never contains secrets.
    return Response.json({ error: 'Internal error', reason: String((err && err.message) || err) }, { status: 500 });
  }
}
