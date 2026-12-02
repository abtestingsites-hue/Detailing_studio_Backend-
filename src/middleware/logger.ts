import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { metricsService } from '../services/metrics';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();

  // Extract or generate request and correlation IDs
  const requestId = (req.headers['x-request-id'] as string) || `req_${crypto.randomBytes(8).toString('hex')}`;
  const correlationId = (req.headers['x-correlation-id'] as string) || requestId;

  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Correlation-Id', correlationId);

  // Capture response finish to log completion and metrics
  res.on('finish', () => {
    const durationMs = Date.now() - startTime;
    const statusCode = res.statusCode;
    const tenantId = req.headers['x-tenant-id'] || 'anonymous';

    // Record metric
    const route = req.route ? req.route.path : req.path;
    metricsService.recordRequest(req.method, route, statusCode, durationMs);

    // Structured JSON log entry (never log tokens or passwords)
    if (process.env.NODE_ENV !== 'test') {
      const logEntry = {
        timestamp: new Date().toISOString(),
        level: statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info',
        requestId,
        correlationId,
        method: req.method,
        path: req.path,
        statusCode,
        durationMs,
        tenantId,
        clientIp: req.ip || req.socket.remoteAddress,
      };

      if (logEntry.level === 'error') {
        console.error(JSON.stringify(logEntry));
      } else if (logEntry.level === 'warn') {
        console.warn(JSON.stringify(logEntry));
      } else {
        console.log(JSON.stringify(logEntry));
      }
    }
  });

  next();
}

