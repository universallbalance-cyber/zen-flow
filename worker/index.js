// Cloudflare Worker entry. /api/* goes to the payment and unlock handlers;
// everything else is served from the built web app in ./dist (see wrangler.jsonc).
import { onRequestPost as createOrder } from '../functions/api/paypal-create-order.js';
import { onRequestPost as captureOrder } from '../functions/api/paypal-capture-order.js';
import { onRequestPost as verifyEntitlement } from '../functions/api/verify-entitlement.js';

const routes = {
  '/api/paypal-create-order': createOrder,
  '/api/paypal-capture-order': captureOrder,
  '/api/verify-entitlement': verifyEntitlement,
};

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname.startsWith('/api/')) {
      const handler = routes[pathname];
      if (!handler) return Response.json({ error: 'Not found' }, { status: 404 });
      if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
      return handler({ request, env });
    }

    return env.ASSETS.fetch(request);
  },
};
