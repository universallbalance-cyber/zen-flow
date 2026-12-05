const crypto = require('crypto');
const { verifyToken } = require('./_lib/token');

// Optional owner code: set OWNER_RESTORE_CODE in Vercel to unlock the app on your own
// devices without a PayPal order. Customers' signed codes are unaffected.
function isOwnerCode(token) {
  const owner = process.env.OWNER_RESTORE_CODE;
  if (!owner || owner.length < 16 || typeof token !== 'string') return false;
  const a = Buffer.from(token);
  const b = Buffer.from(owner);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let token;
  try {
    token = req.body && req.body.token;
  } catch {
    token = undefined;
  }

  if (isOwnerCode(token)) {
    res.status(200).json({ valid: true });
    return;
  }

  const payload = verifyToken(token);
  res.status(200).json({ valid: Boolean(payload && payload.entitled) });
};
