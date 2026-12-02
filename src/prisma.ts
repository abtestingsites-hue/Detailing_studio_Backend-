import { PrismaClient } from '@prisma/client';

// Configure Prisma Client with production logging and performance instrumentation
export const prisma = new PrismaClient({
  log:
    process.env.NODE_ENV === 'development'
      ? [
          { emit: 'event', level: 'query' },
          { emit: 'stdout', level: 'error' },
          { emit: 'stdout', level: 'warn' },
        ]
      : [
          { emit: 'stdout', level: 'error' },
          { emit: 'stdout', level: 'warn' },
        ],
});

// Instrument slow query detection (threshold: 200ms)
if (process.env.NODE_ENV === 'development') {
  (prisma as any).$on('query', (e: any) => {
    if (e.duration > 200) {
      console.warn(`[SLOW DATABASE QUERY ${e.duration}ms]: ${e.query}`);
    }
  });
}

/**
 * Validates database connectivity and measures round-trip query latency
 */
export async function checkDatabaseHealth(): Promise<{
  status: 'healthy' | 'unhealthy';
  latencyMs: number;
  error?: string;
}> {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      status: 'healthy',
      latencyMs: Date.now() - start,
    };
  } catch (err: any) {
    return {
      status: 'unhealthy',
      latencyMs: Date.now() - start,
      error: err.message,
    };
  }
}

// Graceful connection termination on process exit
const disconnectPrisma = async () => {
  try {
    await prisma.$disconnect();
  } catch {
    // Ignore error during process teardown
  }
};

process.on('SIGTERM', disconnectPrisma);
process.on('SIGINT', disconnectPrisma);
process.on('beforeExit', disconnectPrisma);
