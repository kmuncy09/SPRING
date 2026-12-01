const crypto = require('crypto');

const sessions = new Map(); // token -> expiry timestamp
const TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function login(username, password) {
  const expectedUser = process.env.ADMIN_USERNAME || '';
  const expectedPass = process.env.ADMIN_PASSWORD || '';
  if (!expectedUser || !expectedPass) return null; // admin not configured
  if (username !== expectedUser || password !== expectedPass) return null;
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, Date.now() + TTL_MS);
  return token;
}

function isValid(token) {
  if (!token) return false;
  const exp = sessions.get(token);
  if (!exp) return false;
  if (Date.now() > exp) { sessions.delete(token); return false; }
  return true;
}

function logout(token) { sessions.delete(token); }

function requireAdmin(req, res, next) {
  const token = req.headers['x-admin-token'] || req.body?.adminToken;
  if (!isValid(token)) return res.status(401).json({ ok: false, error: 'ADMIN_AUTH_REQUIRED' });
  next();
}

module.exports = { login, isValid, logout, requireAdmin };
