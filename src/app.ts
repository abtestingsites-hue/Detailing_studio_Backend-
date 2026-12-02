import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { secureUpload, defaultStorage } from './middleware/upload';
import { resolveTenantContext } from './middleware/tenant';
import { authenticateToken, optionalAuth } from './middleware/auth';

import authRoutes from './routes/authRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import crmRoutes from './routes/crmRoutes';
import customerRoutes from './routes/customerRoutes';
import serviceRoutes from './routes/serviceRoutes';
import productRoutes from './routes/productRoutes';
import quotationRoutes from './routes/quotationRoutes';
import bookingRoutes from './routes/bookingRoutes';
import workshopRoutes from './routes/workshopRoutes';
import portalRoutes from './routes/portalRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import financeRoutes from './routes/financeRoutes';
import supplierRoutes from './routes/supplierRoutes';
import marketingRoutes from './routes/marketingRoutes';
import automationRoutes from './routes/automationRoutes';
import supportRoutes from './routes/supportRoutes';
import employeeRoutes from './routes/employeeRoutes';
import aiRoutes from './routes/aiRoutes';
import settingsRoutes from './routes/settingsRoutes';
import subscriptionRoutes from './routes/subscriptionRoutes';
import platformRoutes from './routes/platformRoutes';
import realtimeRoutes from './routes/realtimeRoutes';
import reportRoutes from './routes/reportRoutes';
import accessControlRoutes from './routes/accessControlRoutes';
import { securityHeaders, getCorsOptions, rateLimiter, errorSanitizer } from './middleware/security';
import { requestLogger } from './middleware/logger';
import { metricsService } from './services/metrics';
import { checkDatabaseHealth } from './prisma';

export const app = express();

app.use(securityHeaders);
app.use(cors(getCorsOptions()));
app.use(requestLogger);
app.use(rateLimiter);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

// Secure file upload endpoint with MIME and extension whitelisting
app.post('/api/upload', secureUpload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: 'No file uploaded or file rejected by security policy' });
  }
  const result = await defaultStorage.uploadFile(req.file);
  return res.json({
    success: true,
    url: result.url,
    filename: result.filename,
    type: result.type,
    caption: req.file.originalname
  });
});

// Global Health & Status
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'AutoStudio 360 - Automotive Detailing & Customization OS',
    database: 'Supabase PostgreSQL',
    architecture: 'Multi-Tenant Modular Monolith',
    timestamp: new Date().toISOString()
  });
});

// Container Liveness Probe
app.get('/api/health/live', (req, res) => {
  res.json({ status: 'alive', uptimeSeconds: Math.floor(process.uptime()) });
});

// Container Readiness Probe (Validates DB connectivity)
app.get('/api/health/ready', async (req, res) => {
  const dbHealth = await checkDatabaseHealth();
  const isReady = dbHealth.status === 'healthy';
  res.status(isReady ? 200 : 503).json({
    status: isReady ? 'ready' : 'unhealthy',
    database: dbHealth,
    memory: process.memoryUsage(),
  });
});

// Telemetry & Metrics Exporter
app.get('/api/metrics', (req, res) => {
  if (req.query.format === 'json') {
    return res.json(metricsService.getMetricsSummary());
  }
  res.setHeader('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
  return res.send(metricsService.getPrometheusFormat());
});

// Public Authentication & Live Customer Tracking Portal (No login required)
app.use('/api/auth', authRoutes);
app.use('/api/portal', portalRoutes);

// Apply Authentication parser & Tenant Context Resolution across all operational endpoints
app.use('/api', optionalAuth);
app.use('/api', resolveTenantContext);

// Attach operational routes (supporting both legacy paths and v1 conventions)
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/crm', crmRoutes);
app.use('/api/crm', customerRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/products', productRoutes);
app.use('/api/quotations', quotationRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/workshop', workshopRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/marketing', marketingRoutes);
app.use('/api/automations', automationRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/billing', subscriptionRoutes);
app.use('/api/platform', platformRoutes);
app.use('/api/realtime', realtimeRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/access-control', accessControlRoutes);

// Export standardized /api/v1 aliases
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/portal', portalRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/crm', crmRoutes);
app.use('/api/v1/customers', customerRoutes);
app.use('/api/v1/vehicles', customerRoutes);
app.use('/api/v1/services', serviceRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/quotations', quotationRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/workshop', workshopRoutes);
app.use('/api/v1/inventory', inventoryRoutes);
app.use('/api/v1/finance', financeRoutes);
app.use('/api/v1/suppliers', supplierRoutes);
app.use('/api/v1/marketing', marketingRoutes);
app.use('/api/v1/automations', automationRoutes);
app.use('/api/v1/support', supportRoutes);
app.use('/api/v1/employees', employeeRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/settings', settingsRoutes);
app.use('/api/v1/billing', subscriptionRoutes);
app.use('/api/v1/platform', platformRoutes);
app.use('/api/v1/realtime', realtimeRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/access-control', accessControlRoutes);

// Error Sanitizer must be attached after all routes
app.use(errorSanitizer);

export default app;
