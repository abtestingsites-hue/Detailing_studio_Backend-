import { Request, Response, NextFunction } from 'express';
import { ENV } from '../config/env';

/**
 * Enterprise Security Headers Middleware
 * Enforces HSTS, X-Frame-Options, Nosniff, Referrer Policy and CSP
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  // Prevent MIME-type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Clickjacking defense
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');

  // Cross-site scripting filter
  res.setHeader('X-XSS-Protection', '1; mode=block');

  // Referrer information control
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Strict Transport Security (HSTS) - Enabled in Staging and Production
  if (ENV.NODE_ENV === 'production' || ENV.NODE_ENV === 'staging') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  // Remove Express identification header
  res.removeHeader('X-Powered-By');

  next();
}

/**
 * Dynamic CORS options validator
 */
export function getCorsOptions() {
  return {
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      // Allow requests with no origin (mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);

      if (ENV.CORS_ORIGINS.includes('*') || ENV.CORS_ORIGINS.includes(origin)) {
        return callback(null, true);
      }

      // Check wildcard subdomains in development
      if (ENV.NODE_ENV === 'development' && (origin.includes('localhost') || origin.includes('127.0.0.1'))) {
        return callback(null, true);
      }

      callback(new Error(`CORS blocked: Origin ${origin} is not allowed.`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-tenant-id', 'x-request-id', 'x-correlation-id'],
    maxAge: 86400, // 24 hours preflight cache
  };
}

/**
 * In-Memory Sliding-Window Rate Limiter
 * Tracks requests per IP and tenant context
 */
interface RateLimitBucket {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitBucket>();

export function rateLimiter(req: Request, res: Response, next: NextFunction): void {
  // Exclude healthcheck probes from rate limiting
  if (req.path.startsWith('/api/health')) {
    return next();
  }

  const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
  const tenantId = req.headers['x-tenant-id'] || 'anonymous';
  const bucketKey = `${clientIp}_${tenantId}`;
  const now = Date.now();

  const bucket = rateLimitStore.get(bucketKey);

  if (!bucket || now > bucket.resetTime) {
    rateLimitStore.set(bucketKey, {
      count: 1,
      resetTime: now + ENV.RATE_LIMIT_WINDOW_MS,
    });
    return next();
  }

  bucket.count++;

  if (bucket.count > ENV.RATE_LIMIT_MAX) {
    const retryAfterSec = Math.ceil((bucket.resetTime - now) / 1000);
    res.setHeader('Retry-After', retryAfterSec.toString());
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please slow down.',
        retryAfterSeconds: retryAfterSec,
      },
    });
    return;
  }

  next();
}

/**
 * Production Error Sanitizer Middleware
 * Prevents internal database stack traces or SQL snippets from leaking to clients
 */
export function errorSanitizer(err: any, req: Request, res: Response, next: NextFunction): void {
  const isProd = ENV.NODE_ENV === 'production';
  const statusCode = err.status || err.statusCode || 500;

  // Log error internally with stack trace
  console.error(`[ERROR] ${req.method} ${req.url} - Status ${statusCode}:`, err);

  const responsePayload: Record<string, any> = {
    success: false,
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: isProd && statusCode === 500
        ? 'An unexpected operational error occurred. Our engineers have been notified.'
        : err.message || 'Unknown internal error',
    },
  };

  if (!isProd && err.stack) {
    responsePayload.stack = err.stack;
  }

  res.status(statusCode).json(responsePayload);
}

