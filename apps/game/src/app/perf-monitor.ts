/**
 * Rolling frame-time statistics for client performance telemetry. The monitor
 * itself is renderer-agnostic: callers feed frame deltas each rAF and supply
 * render stats (draw calls, triangles) from the WebGL renderer when sampling.
 */

const WINDOW_SIZE = 240;

export interface PerfStats {
  fpsAvg: number;
  fpsLow1: number;
  frameMsAvg: number;
  frames: number;
}

export interface PerfReportPayload extends PerfStats {
  drawCalls: number;
  triangles: number;
  heapMb: number | null;
  userAgent: string;
}

export class PerfMonitor {
  private readonly frameTimes: number[] = [];
  private cursor = 0;
  private recorded = 0;

  recordFrame(deltaMs: number): void {
    if (this.frameTimes.length < WINDOW_SIZE) {
      this.frameTimes.push(deltaMs);
    } else {
      this.frameTimes[this.cursor] = deltaMs;
    }
    this.cursor = (this.cursor + 1) % WINDOW_SIZE;
    this.recorded += 1;
  }

  stats(): PerfStats {
    const count = Math.min(this.recorded, this.frameTimes.length);
    if (count === 0) return { fpsAvg: 0, fpsLow1: 0, frameMsAvg: 0, frames: 0 };
    const slice = this.frameTimes.slice(0, count);
    const sum = slice.reduce((acc, value) => acc + value, 0);
    const avgMs = sum / count;
    const sorted = [...slice].sort((a, b) => b - a);
    const lowCount = Math.max(1, Math.ceil(count / 100));
    const lowSum = sorted.slice(0, lowCount).reduce((acc, value) => acc + value, 0);
    const lowMs = lowSum / lowCount;
    return {
      fpsAvg: avgMs > 0 ? 1000 / avgMs : 0,
      fpsLow1: lowMs > 0 ? 1000 / lowMs : 0,
      frameMsAvg: avgMs,
      frames: this.recorded,
    };
  }

  report(drawCalls: number, triangles: number): PerfReportPayload {
    const memory = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    return {
      ...this.stats(),
      drawCalls,
      triangles,
      heapMb: memory ? memory.usedJSHeapSize / (1024 * 1024) : null,
      userAgent: navigator.userAgent,
    };
  }
}
