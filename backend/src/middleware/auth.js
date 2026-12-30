const jwt = require('jsonwebtoken');
const { db } = require('../db');

const KNOWN_PLACEHOLDER_SECRETS = new Set([
  'your-super-secret-jwt-key-change-me',
  'your-secret-key',
  'changeme',
  'secret',
]);

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || typeof secret !== 'string' || secret.length < 32 || KNOWN_PLACEHOLDER_SECRETS.has(secret)) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters and cannot be a placeholder.');
  }
  return secret;
}

async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const bearerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  let cookieToken = null;
  if (req.headers.cookie) {
    for (const part of req.headers.cookie.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k === 'wc_admin_session') {
        cookieToken = decodeURIComponent(v);
        break;
      }
    }
  }

  const token = cookieToken || bearerToken;
  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    const result = await db.execute({
      sql: 'SELECT id, email, role, COALESCE(token_version, 0) AS token_version FROM users WHERE id = ?',
      args: [decoded.id],
    });
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Account no longer exists.' });
    }
    const user = result.rows[0];
    if (Number(user.token_version) !== Number(decoded.tokenVersion ?? 0)) {
      return res.status(401).json({ error: 'Session has been revoked. Please sign in again.' });
    }
    req.user = { id: user.id, email: user.email, role: user.role, token_version: user.token_version };
    return next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid or expired token.' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  return res.status(403).json({ error: 'Admin access required.' });
}

module.exports = { authenticateToken, requireAdmin, getJwtSecret };
