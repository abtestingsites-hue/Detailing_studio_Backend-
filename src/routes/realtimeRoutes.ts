import { Router, Request, Response } from 'express';
import { realtimeHub } from '../services/realtimeService';
import crypto from 'crypto';

const router = Router();

/**
 * GET /api/realtime/stream
 * Server-Sent Events (SSE) broadcast stream for live inventory, POS bills, GRNs and alerts
 */
router.get('/stream', (req: Request, res: Response) => {
  const tenantId = (req.query.tenantId as string) || req.tenantId || '1';
  const clientId = crypto.randomUUID();

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable proxy buffering for nginx
  res.flushHeaders?.();

  realtimeHub.registerClient(clientId, res, tenantId);

  req.on('close', () => {
    realtimeHub.removeClient(clientId);
  });
});

/**
 * GET /api/realtime/status
 * Health check on realtime hub
 */
router.get('/status', (req: Request, res: Response) => {
  res.json({
    success: true,
    connectedClients: realtimeHub.getConnectedCount(),
    timestamp: new Date().toISOString()
  });
});

export default router;
