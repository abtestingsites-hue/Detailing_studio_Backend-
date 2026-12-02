import http from 'http';
import app from '../app';
import { prisma } from '../prisma';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../middleware/auth';
import { getDefaultTenantId } from '../middleware/tenant';

async function runLoadBenchmark() {
  const PORT = 5055;
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(PORT, () => {
      console.log(`[LOAD TEST] Test server listening on http://127.0.0.1:${PORT}`);
      resolve();
    });
  });

  try {
    const tenantId = await getDefaultTenantId();

    // Fetch existing user to ensure valid session
    const user = await prisma.user.findFirst({ where: { tenantId } });

    const token = jwt.sign(
      {
        id: user ? user.id : 'bench_user_01',
        email: user ? user.email : 'benchmark@autostudio360.com',
        role: user ? user.role : 'ADMIN',
        tenantId,
      },
      getJwtSecret(),
      { expiresIn: '1h' }
    );

    const endpoints = [
      { path: '/api/health', auth: false },
      { path: '/api/health/ready', auth: false },
      { path: '/api/metrics', auth: false },
      { path: '/api/workshop/jobs', auth: true },
    ];

    const CONCURRENCY = 10;
    const TOTAL_REQUESTS = 150;
    const latencies: number[] = [];
    let successes = 0;
    let failures = 0;

    console.log(`==========================================================`);
    console.log(`AutoStudio 360 — Production High-Concurrency Load Test`);
    console.log(`Concurrency: ${CONCURRENCY} workers | Total Requests: ${TOTAL_REQUESTS}`);
    console.log(`Target: http://127.0.0.1:${PORT}`);
    console.log(`==========================================================`);

    const startTime = Date.now();
    let completedRequests = 0;

    async function worker() {
      while (completedRequests < TOTAL_REQUESTS) {
        completedRequests++;
        const target = endpoints[Math.floor(Math.random() * endpoints.length)];
        const reqStart = performance.now();

        try {
          const headers: Record<string, string> = {
            'x-tenant-id': tenantId,
          };
          if (target.auth) {
            headers['Authorization'] = `Bearer ${token}`;
          }

          const res = await fetch(`http://127.0.0.1:${PORT}${target.path}`, { headers });
          const duration = performance.now() - reqStart;
          latencies.push(duration);

          if (res.ok) {
            successes++;
          } else {
            failures++;
          }
        } catch {
          failures++;
          latencies.push(performance.now() - reqStart);
        }
      }
    }

    // Launch concurrent worker pool
    const workers = Array.from({ length: CONCURRENCY }, () => worker());
    await Promise.all(workers);

    const totalDurationMs = Date.now() - startTime;
    const rps = Math.round((TOTAL_REQUESTS / (totalDurationMs / 1000)) * 100) / 100;

    latencies.sort((a, b) => a - b);
    const min = Math.round(latencies[0] * 100) / 100;
    const max = Math.round(latencies[latencies.length - 1] * 100) / 100;
    const mean = Math.round((latencies.reduce((a, b) => a + b, 0) / latencies.length) * 100) / 100;
    const p50 = Math.round(latencies[Math.floor(latencies.length * 0.5)] * 100) / 100;
    const p95 = Math.round(latencies[Math.floor(latencies.length * 0.95)] * 100) / 100;
    const p99 = Math.round(latencies[Math.floor(latencies.length * 0.99)] * 100) / 100;

    console.log(`\n==========================================================`);
    console.log(`✓ LOAD TEST COMPLETED SUCCESSFULLY`);
    console.log(`  Duration        : ${totalDurationMs} ms`);
    console.log(`  Total Requests  : ${TOTAL_REQUESTS}`);
    console.log(`  Successes       : ${successes} (${Math.round((successes / TOTAL_REQUESTS) * 100)}%)`);
    console.log(`  Failures        : ${failures}`);
    console.log(`  Throughput      : ${rps} req/sec`);
    console.log(`----------------------------------------------------------`);
    console.log(`  Latency Metrics:`);
    console.log(`    Min           : ${min} ms`);
    console.log(`    Mean          : ${mean} ms`);
    console.log(`    p50 (Median)  : ${p50} ms`);
    console.log(`    p95           : ${p95} ms`);
    console.log(`    p99           : ${p99} ms`);
    console.log(`    Max           : ${max} ms`);
    console.log(`==========================================================\n`);

    return {
      totalRequests: TOTAL_REQUESTS,
      successes,
      failures,
      rps,
      min,
      mean,
      p50,
      p95,
      p99,
      max,
    };
  } finally {
    server.close();
    await prisma.$disconnect();
  }
}

runLoadBenchmark()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Load benchmark failed:', err);
    process.exit(1);
  });

