import { verifyToken, isOwnerCode } from '../_lib/token.js';

export async function onRequestPost({ request, env }) {
  let token;
  try {
    token = (await request.json()).token;
  } catch {
    token = undefined;
  }

  if (await isOwnerCode(env, token)) {
    return Response.json({ valid: true });
  }

  const payload = await verifyToken(env, token);
  return Response.json({ valid: Boolean(payload && payload.entitled) });
}
