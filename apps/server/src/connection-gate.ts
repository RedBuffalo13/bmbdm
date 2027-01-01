/**
 * Per-IP sliding-window connection admission. Cheap to check before the
 * websocket upgrade completes, so flood connections are destroyed before
 * they cost a handshake.
 */
export class ConnectionGate {
  private readonly timestampsByIp = new Map<string, number[]>();

  constructor(
    private readonly maxPerWindow: number,
    private readonly windowMs: number,
  ) {}

  admit(ip: string, now = Date.now()): boolean {
    const timestamps = this.prune(ip, now);
    if (timestamps.length >= this.maxPerWindow) return false;
    timestamps.push(now);
    this.timestampsByIp.set(ip, timestamps);
    return true;
  }

  private prune(ip: string, now: number): number[] {
    const timestamps = (this.timestampsByIp.get(ip) ?? []).filter(
      (timestamp) => now - timestamp < this.windowMs,
    );
    if (timestamps.length === 0) this.timestampsByIp.delete(ip);
    else this.timestampsByIp.set(ip, timestamps);
    return timestamps;
  }

  get trackedIps(): number {
    return this.timestampsByIp.size;
  }
}
