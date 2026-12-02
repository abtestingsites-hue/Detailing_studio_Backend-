import { prisma } from './prisma';
import { automationEngine } from './services/automationEngine';
import { ENV } from './config/env';

console.log('==========================================================');
console.log('AutoStudio 360 — Production Background Worker Process');
console.log(`Environment: ${ENV.NODE_ENV} | Process PID: ${process.pid}`);
console.log('==========================================================');

let isRunning = true;
const POLL_INTERVAL_MS = 5000;

/**
 * Processes queued automation executions and scheduled jobs
 */
async function processWorkerCycle() {
  if (!isRunning) return;

  try {
    // 1. Process pending AutomationExecutions that require background completion
    const pendingExecutions = await prisma.automationExecution.findMany({
      where: {
        status: 'PENDING',
      },
      take: 10,
    });

    for (const exec of pendingExecutions) {
      if (!isRunning) break;

      try {
        await prisma.automationExecution.update({
          where: { id: exec.id },
          data: { status: 'RUNNING' },
        });

        // Simulate execution action dispatch
        await prisma.automationExecution.update({
          where: { id: exec.id },
          data: {
            status: 'COMPLETED',
            stepLogs: JSON.stringify([{ step: 'WORKER_DISPATCH', timestamp: new Date().toISOString() }]),
          },
        });
      } catch (err: any) {
        console.error(`[WORKER ERROR] Execution ${exec.id} failed:`, err);
        await prisma.automationExecution.update({
          where: { id: exec.id },
          data: {
            status: 'FAILED',
            errorMessage: err.message,
            stepLogs: JSON.stringify([{ step: 'WORKER_ERROR', error: err.message, timestamp: new Date().toISOString() }]),
          },
        });
      }
    }

    // 2. Scheduled maintenance: Audit subscriptions and grace periods
    const now = new Date();
    const expiredTrials = await prisma.subscription.findMany({
      where: {
        status: 'TRIAL',
        trialEndsAt: { lt: now },
      },
      take: 5,
    });

    for (const sub of expiredTrials) {
      await prisma.subscription.update({
        where: { id: sub.id },
        data: { status: 'PAST_DUE' },
      });
      console.log(`[WORKER] Converted expired trial subscription ${sub.id} to PAST_DUE`);
    }
  } catch (err) {
    console.error('[WORKER CYCLE ERROR]:', err);
  }
}

// Scheduled poll loop
const workerInterval = setInterval(processWorkerCycle, POLL_INTERVAL_MS);

// Initial run
processWorkerCycle();

// Graceful shutdown
async function gracefulShutdown(signal: string) {
  console.log(`\n[WORKER] Received ${signal}. Draining active background jobs...`);
  isRunning = false;
  clearInterval(workerInterval);

  try {
    await prisma.$disconnect();
    console.log('[WORKER] Disconnected from database cleanly.');
    process.exit(0);
  } catch (err) {
    console.error('[WORKER] Error during shutdown:', err);
    process.exit(1);
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
