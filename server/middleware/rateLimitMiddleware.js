/**
 * Lightweight zero-dependency sliding-window rate limiter middleware for auth endpoints.
 */
function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 20, message } = {}) {
  const hits = new Map();

  return function rateLimiter(req, res, next) {
    const now = Date.now();
    if (hits.size > 500) {
      for (const [k, v] of hits.entries()) {
        if (v.resetAt <= now) hits.delete(k);
      }
    }
    const key =
      req.ip ||
      req.headers["x-forwarded-for"] ||
      req.socket?.remoteAddress ||
      "unknown";
    const entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (entry.count >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.set("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message: message || `Too many requests. Please try again in ${retryAfterSec}s.`,
      });
    }

    entry.count += 1;
    return next();
  };
}

module.exports = { createRateLimiter };
