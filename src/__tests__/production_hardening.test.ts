import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app';
import { validateEnvironment } from '../config/env';

describe('AutoStudio 360 — Phase 7: Production Hardening, Security & Health Test Suite', () => {
  // -----------------------------------------------------------
  // 1. Container Health Probes
  // -----------------------------------------------------------
  describe('Part 1: Container Health & Readiness Probes', () => {
    it('should return 200 OK for general health probe (/api/health)', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('online');
      expect(res.body.database).toContain('PostgreSQL 17');
    });

    it('should return 200 OK for Kubernetes liveness probe (/api/health/live)', async () => {
      const res = await request(app).get('/api/health/live');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('alive');
      expect(typeof res.body.uptimeSeconds).toBe('number');
    });

    it('should return 200 OK for Kubernetes readiness probe (/api/health/ready)', async () => {
      const res = await request(app).get('/api/health/ready');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ready');
      expect(res.body.database.status).toBe('healthy');
      expect(typeof res.body.database.latencyMs).toBe('number');
    });
  });

  // -----------------------------------------------------------
  // 2. Telemetry & Metrics Exporter
  // -----------------------------------------------------------
  describe('Part 2: Observability & Prometheus Metrics Exporter', () => {
    it('should return Prometheus formatted metrics at /api/metrics', async () => {
      const res = await request(app).get('/api/metrics');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/plain');
      expect(res.text).toContain('autostudio_uptime_seconds');
      expect(res.text).toContain('autostudio_http_requests_total');
      expect(res.text).toContain('autostudio_memory_heap_used_mb');
    });

    it('should return JSON metrics summary when requested via ?format=json', async () => {
      const res = await request(app).get('/api/metrics?format=json');
      expect(res.status).toBe(200);
      expect(res.body.totalRequests).toBeGreaterThanOrEqual(1);
      expect(res.body.latency).toBeDefined();
      expect(res.body.memory).toBeDefined();
    });
  });

  // -----------------------------------------------------------
  // 3. Security Headers & Request Tracking
  // -----------------------------------------------------------
  describe('Part 3: Enterprise Security Headers & Correlation Tracking', () => {
    it('should inject security headers on every HTTP response', async () => {
      const res = await request(app).get('/api/health');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(res.headers['x-xss-protection']).toBe('1; mode=block');
      expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    });

    it('should assign and propagate X-Request-Id and X-Correlation-Id', async () => {
      const res = await request(app)
        .get('/api/health')
        .set('x-correlation-id', 'custom-trace-uuid-1234');

      expect(res.headers['x-request-id']).toBeDefined();
      expect(res.headers['x-correlation-id']).toBe('custom-trace-uuid-1234');
    });
  });

  // -----------------------------------------------------------
  // 4. Environment Secrets Hardening Validator
  // -----------------------------------------------------------
  describe('Part 4: Environment Validation Engine', () => {
    it('should validate valid environment configuration successfully', () => {
      const env = validateEnvironment();
      expect(env.PORT).toBeDefined();
      expect(env.DATABASE_URL).toBeDefined();
      expect(env.JWT_SECRET).toBeDefined();
    });

    it('should reject production configuration if JWT_SECRET is default or short', () => {
      const originalEnv = process.env.NODE_ENV;
      const originalSecret = process.env.JWT_SECRET;

      try {
        process.env.NODE_ENV = 'production';
        process.env.JWT_SECRET = 'short';

        expect(() => validateEnvironment()).toThrow(
          /JWT_SECRET must be at least 32 characters long in production/
        );
      } finally {
        process.env.NODE_ENV = originalEnv;
        process.env.JWT_SECRET = originalSecret;
      }
    });
  });
});

