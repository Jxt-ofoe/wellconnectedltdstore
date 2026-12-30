const fallbackMap = new Map();

function checkFallback(key, limit, windowMs) {
  const now = Date.now();
  const record = fallbackMap.get(key);
  if (!record || now >= record.resetAt) {
    fallbackMap.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  record.count += 1;
  fallbackMap.set(key, record);
  if (record.count > limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((record.resetAt - now) / 1000)),
    };
  }
  return { allowed: true };
}

export async function checkRateLimit(db, key, { limit = 5, windowMs = 15 * 60 * 1000 } = {}) {
  const now = Date.now();
  const safeKey = String(key).slice(0, 200);

  if (!db) {
    return checkFallback(safeKey, limit, windowMs);
  }

  try {
    // Opportunistic cleanup of expired buckets (~5% of requests)
    if (Math.random() < 0.05) {
      db.execute({ sql: 'DELETE FROM rate_limits WHERE reset_at < ?', args: [now] }).catch(() => {});
    }

    const existing = await db.execute({
      sql: 'SELECT count, reset_at FROM rate_limits WHERE key = ?',
      args: [safeKey],
    });

    if (existing.rows.length === 0 || Number(existing.rows[0].reset_at) <= now) {
      const resetAt = now + windowMs;
      await db.execute({
        sql: 'INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at',
        args: [safeKey, resetAt],
      });
      return { allowed: true };
    }

    const nextCount = Number(existing.rows[0].count) + 1;
    const resetAt = Number(existing.rows[0].reset_at);

    await db.execute({
      sql: 'UPDATE rate_limits SET count = ? WHERE key = ?',
      args: [nextCount, safeKey],
    });

    if (nextCount > limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
      };
    }

    return { allowed: true };
  } catch (err) {
    console.warn('Rate limit DB fallback triggered:', err?.message || err);
    return checkFallback(safeKey, limit, windowMs);
  }
}
