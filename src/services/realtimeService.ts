import { Response } from 'express';
import { EventEmitter } from 'events';

export interface RealtimeEvent {
  type: 'STOCK_UPDATED' | 'INVOICE_CREATED' | 'ALERT_TRIGGERED' | 'GRN_RECORDED' | 'MATERIAL_CONSUMED' | 'PAYMENT_RECEIVED' | 'HEARTBEAT';
  tenantId?: string;
  data: any;
  timestamp: string;
}

interface SSEClient {
  id: string;
  res: Response;
  tenantId: string;
}

class RealtimeHub extends EventEmitter {
  private clients: Map<string, SSEClient> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();
    this.setMaxListeners(100);
    this.startHeartbeat();
  }

  private startHeartbeat() {
    if (this.heartbeatInterval) return;
    this.heartbeatInterval = setInterval(() => {
      this.broadcast({
        type: 'HEARTBEAT',
        data: { time: new Date().toISOString() },
        timestamp: new Date().toISOString()
      });
    }, 25000); // 25s keepalive ping
  }

  public registerClient(id: string, res: Response, tenantId: string): void {
    this.clients.set(id, { id, res, tenantId });

    // Send connection established payload
    const initialMsg: RealtimeEvent = {
      type: 'HEARTBEAT',
      tenantId,
      data: { status: 'CONNECTED', clientId: id, connectedAt: new Date().toISOString() },
      timestamp: new Date().toISOString()
    };
    res.write(`data: ${JSON.stringify(initialMsg)}\n\n`);
  }

  public removeClient(id: string): void {
    this.clients.delete(id);
  }

  public broadcast(event: RealtimeEvent): void {
    const payloadString = `data: ${JSON.stringify(event)}\n\n`;

    this.clients.forEach((client, id) => {
      // If event is scoped to a tenant, only send to matching clients
      if (event.tenantId && client.tenantId && client.tenantId !== event.tenantId) {
        return;
      }

      try {
        client.res.write(payloadString);
      } catch (err) {
        this.clients.delete(id);
      }
    });

    this.emit('event', event);
  }

  public getConnectedCount(): number {
    return this.clients.size;
  }
}

export const realtimeHub = new RealtimeHub();
