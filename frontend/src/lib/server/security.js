const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const ADMIN_COOKIE_NAME = 'wc_admin_session';
const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60; // 8 hours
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

function signAdminToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      tokenVersion: Number(user.token_version || 0),
    },
    getJwtSecret(),
    { algorithm: 'HS256', expiresIn: `${SESSION_MAX_AGE_SECONDS}s` }
  );
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function extractAuthToken(request) {
  const cookieHeader = request.headers.get('cookie');
  const cookies = parseCookies(cookieHeader);
  if (cookies[ADMIN_COOKIE_NAME]) {
    return cookies[ADMIN_COOKIE_NAME];
  }
  const auth = request.headers.get('authorization');
  if (auth && auth.startsWith('Bearer ')) {
    const bearer = auth.slice(7).trim();
    if (bearer) return bearer;
  }
  return null;
}

function buildSessionCookie(token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SECONDS}${secure}`;
}

function buildClearSessionCookie() {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${ADMIN_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

function getClientIp(request) {
  const vercelIp = request.headers.get('x-vercel-forwarded-for');
  if (vercelIp) return vercelIp.split(',')[0].trim();

  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();

  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const hops = forwarded
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (hops.length > 0) return hops[hops.length - 1];
  }

  return '127.0.0.1';
}

function validateImageUrl(url) {
  if (!url) return '';
  if (typeof url !== 'string') return null;
  const trimmed = url.trim().slice(0, 500);
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..')) return null;
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function logSecurityEvent(event, meta = {}) {
  const payload = {
    ts: new Date().toISOString(),
    type: 'security_event',
    event,
    ...meta,
  };
  console.info(JSON.stringify(payload));
}

module.exports = {
  ADMIN_COOKIE_NAME,
  getJwtSecret,
  signAdminToken,
  extractAuthToken,
  buildSessionCookie,
  buildClearSessionCookie,
  getClientIp,
  validateImageUrl,
  timingSafeEqualStr,
  logSecurityEvent,
};
