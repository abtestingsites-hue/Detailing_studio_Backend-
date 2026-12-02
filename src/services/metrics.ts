import { Request, Response } from 'express';

interface RequestMetric {
  route: string;
  method: string;
  status: number;
  durationMs: number;
  timestamp: number;
}

class MetricsService {
  private requests: RequestMetric[] = [];
  private maxStoredSamples = 1000;
  private startTime = Date.now();

  recordRequest(method: string, route: string, status: number, durationMs: number): void {
    this.requests.push({
      method,
      route,
      status,
      durationMs,
      timestamp: Date.now(),
    });

    if (this.requests.length > this.maxStoredSamples) {
      this.requests.shift();
    }
  }

  getMetricsSummary() {
    const totalRequests = this.requests.length;
    const uptimeSeconds = Math.floor((Date.now() - this.startTime) / 1000);

    const errorCount = this.requests.filter((r) => r.status >= 500).length;
    const clientErrorCount = this.requests.filter((r) => r.status >= 400 && r.status < 500).length;

    const durations = this.requests.map((r) => r.durationMs).sort((a, b) => a - b);

    const p50 = durations.length > 0 ? durations[Math.floor(durations.length * 0.5)] : 0;
    const p95 = durations.length > 0 ? durations[Math.floor(durations.length * 0.95)] : 0;
    const p99 = durations.length > 0 ? durations[Math.floor(durations.length * 0.99)] : 0;

    const memoryUsage = process.memoryUsage();

    return {
      uptimeSeconds,
      totalRequests,
      errorCount,
      clientErrorCount,
      latency: {
        p50Ms: Math.round(p50 * 100) / 100,
        p95Ms: Math.round(p95 * 100) / 100,
        p99Ms: Math.round(p99 * 100) / 100,
      },
      memory: {
        rssMb: Math.round((memoryUsage.rss / 1024 / 1024) * 100) / 100,
        heapUsedMb: Math.round((memoryUsage.heapUsed / 1024 / 1024) * 100) / 100,
        heapTotalMb: Math.round((memoryUsage.heapTotal / 1024 / 1024) * 100) / 100,
      },
    };
  }

  /**
   * Generates Prometheus exposition format metrics
   */
  getPrometheusFormat(): string {
    const summary = this.getMetricsSummary();
    const lines = [
      '# HELP autostudio_uptime_seconds Total application uptime in seconds',
      '# TYPE autostudio_uptime_seconds counter',
      `autostudio_uptime_seconds ${summary.uptimeSeconds}`,
      '',
      '# HELP autostudio_http_requests_total Total HTTP requests recorded',
      '# TYPE autostudio_http_requests_total counter',
      `autostudio_http_requests_total ${summary.totalRequests}`,
      '',
      '# HELP autostudio_http_errors_total Total 5xx server errors',
      '# TYPE autostudio_http_errors_total counter',
      `autostudio_http_errors_total ${summary.errorCount}`,
      '',
      '# HELP autostudio_http_latency_ms HTTP latency percentiles',
      '# TYPE autostudio_http_latency_ms gauge',
      `autostudio_http_latency_ms{quantile="0.50"} ${summary.latency.p50Ms}`,
      `autostudio_http_latency_ms{quantile="0.95"} ${summary.latency.p95Ms}`,
      `autostudio_http_latency_ms{quantile="0.99"} ${summary.latency.p99Ms}`,
      '',
      '# HELP autostudio_memory_heap_used_mb Heap memory used in MB',
      '# TYPE autostudio_memory_heap_used_mb gauge',
      `autostudio_memory_heap_used_mb ${summary.memory.heapUsedMb}`,
    ];

    return lines.join('\n') + '\n';
  }
}

export const metricsService = new MetricsService();

