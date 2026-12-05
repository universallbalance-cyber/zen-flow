import { paypalBase, getAccessToken } from '../_lib/paypal.js';
import { signToken } from '../_lib/token.js';

const EXPECTED_VALUE = '0.99';
const EXPECTED_CURRENCY = 'USD';

export async function onRequestPost({ request, env }) {
  let orderID;
  try {
    orderID = (await request.json()).orderID;
  } catch {
    orderID = undefined;
  }
  if (typeof orderID !== 'string' || !orderID.trim()) {
    return Response.json({ error: 'orderID is required' }, { status: 400 });
  }

  try {
    const accessToken = await getAccessToken(env);
    const response = await fetch(`${paypalBase(env)}/v2/checkout/orders/${encodeURIComponent(orderID)}/capture`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      console.error('PayPal capture failed', response.status, await response.text());
      return Response.json({ error: 'Could not capture PayPal order' }, { status: 502 });
    }

    const order = await response.json();
    const capture = order?.purchase_units?.[0]?.payments?.captures?.[0];

    const isPaid =
      capture &&
      capture.status === 'COMPLETED' &&
      capture.amount?.value === EXPECTED_VALUE &&
      capture.amount?.currency_code === EXPECTED_CURRENCY;

    if (!isPaid) {
      console.error('PayPal capture did not match expected payment', JSON.stringify(order));
      return Response.json({ error: 'Payment not completed' }, { status: 402 });
    }

    const token = await signToken(env, { entitled: true, orderId: orderID, iat: Date.now() });
    return Response.json({ token });
  } catch (err) {
    console.error('paypal-capture-order error', err);
    // The reason is only a short message such as "PayPal OAuth failed with status 401"; it never contains secrets.
    return Response.json({ error: 'Internal error', reason: String((err && err.message) || err) }, { status: 500 });
  }
}
