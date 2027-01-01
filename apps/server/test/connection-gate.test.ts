import { describe, expect, it } from "vitest";
import { ConnectionGate } from "../src/connection-gate.js";

describe("ConnectionGate", () => {
  it("admits connections up to the per-IP window limit", () => {
    const gate = new ConnectionGate(3, 60_000);
    expect(gate.admit("1.2.3.4", 1000)).toBe(true);
    expect(gate.admit("1.2.3.4", 2000)).toBe(true);
    expect(gate.admit("1.2.3.4", 3000)).toBe(true);
    expect(gate.admit("1.2.3.4", 4000)).toBe(false);
  });

  it("tracks different IPs independently", () => {
    const gate = new ConnectionGate(1, 60_000);
    expect(gate.admit("1.1.1.1", 1000)).toBe(true);
    expect(gate.admit("2.2.2.2", 1000)).toBe(true);
    expect(gate.admit("1.1.1.1", 1001)).toBe(false);
    expect(gate.admit("2.2.2.2", 1001)).toBe(false);
  });

  it("re-admits after the window slides past older timestamps", () => {
    const gate = new ConnectionGate(2, 10_000);
    expect(gate.admit("1.2.3.4", 1000)).toBe(true);
    expect(gate.admit("1.2.3.4", 2000)).toBe(true);
    expect(gate.admit("1.2.3.4", 3000)).toBe(false);
    expect(gate.admit("1.2.3.4", 11_500)).toBe(true);
  });

  it("drops stale IPs from tracking entirely", () => {
    const gate = new ConnectionGate(1, 10_000);
    gate.admit("1.2.3.4", 1000);
    expect(gate.trackedIps).toBe(1);
    gate.admit("1.2.3.4", 20_000);
    expect(gate.trackedIps).toBe(1);
    gate.admit("5.6.7.8", 30_000);
    expect(gate.trackedIps).toBe(2);
  });
});
