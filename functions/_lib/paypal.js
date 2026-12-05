// Shared PayPal REST API helpers for the Pages Functions in ../api.
export function paypalBase(env) {
  return env.PAYPAL_API_BASE || 'https://api-m.sandbox.paypal.com';
}

export async function getAccessToken(env) {
  const clientId = env.PAYPAL_CLIENT_ID || env.EXPO_PUBLIC_PAYPAL_CLIENT_ID;
  const clientSecret = env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('PayPal credentials are not configured');
  }

  const response = await fetch(`${paypalBase(env)}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!response.ok) {
    throw new Error(`PayPal OAuth failed with status ${response.status}`);
  }

  const data = await response.json();
  return data.access_token;
}
