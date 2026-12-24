import { describe, expect, it } from "vitest";
import { checkOptions, newSessionStats, DEFAULT_TIMEOUT_TICKS, DEFAULT_PAUSE_TIMEOUT_TICKS, DEFAULT_PEER_AWAY_TIMEOUT_TICKS } from "./session-types";

describe("session-types exact values (audit 1218ab)", () => {
  it("newSessionStats has exactly the documented counters, all zero", () => {
    expect(newSessionStats()).toEqual({
      updates: 0, stalls: 0, pausedStalls: 0, maxStallRun: 0, packetsSent: 0, packetsReceived: 0, packetsMalformed: 0, packetsStale: 0,
      resentInputs: 0, maxLagTicks: 0, delayRaises: 0, predictedSteps: 0, rollbacks: 0, resimTicks: 0, maxRollbackDepth: 0,
    });
    expect(Object.keys(newSessionStats())).toHaveLength(15);
  });
  it("pins default timeouts", () => {
    expect([DEFAULT_TIMEOUT_TICKS, DEFAULT_PAUSE_TIMEOUT_TICKS, DEFAULT_PEER_AWAY_TIMEOUT_TICKS]).toEqual([250, 1500, 750]);
  });
  it("checkOptions throws the exact message for each option and accepts the boundary", () => {
    expect(() => { checkOptions(0, 0, 0, 1); }).toThrow(new RangeError("batchEvery must be an integer >= 1"));
    expect(() => { checkOptions(1, -1, 0, 1); }).toThrow(new RangeError("rollbackWindow must be an integer >= 0"));
    expect(() => { checkOptions(1, 0, 0.5, 1); }).toThrow(new RangeError("inputDelay must be an integer >= 0"));
    expect(() => { checkOptions(1, 0, 0, 0); }).toThrow(new RangeError("hashInterval must be >= 1"));
    expect(() => { checkOptions(1, 0, 0, 1.5); }).toThrow(new RangeError("hashInterval must be >= 1"));
    expect(() => { checkOptions(1, 0, 0, 1); }).not.toThrow();
  });
});
