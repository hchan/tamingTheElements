import { describe, expect, it } from "vitest";
import { seedSfc32 } from "../rng/seed";
import { AGENT_STREAM_NAMES } from "../rng/streams";
import { AgentRng } from "./agent-rng";

describe("AgentRng audit 1218aa", () => {
  it("draws from the stream named for the side", () => {
    for (const side of [0, 1] as const) {
      const ref = seedSfc32(42, AGENT_STREAM_NAMES[side]);
      const r = new AgentRng();
      expect([r.int({ matchSeed: 42, side }, 1000), r.int({ matchSeed: 42, side }, 1000)]).toEqual([ref.int(1000), ref.int(1000)]);
    }
  });
  it("rebinds when seed or side changes, not otherwise", () => {
    const r = new AgentRng();
    r.int({ matchSeed: 1, side: 0 }, 1000);
    const s = r.save();
    expect(s?.seed).toBe(1);
    expect(s?.side).toBe(0);
    r.int({ matchSeed: 2, side: 1 }, 1000);
    expect(r.save()?.seed).toBe(2);
    expect(r.save()?.side).toBe(1);
    const ref = seedSfc32(2, AGENT_STREAM_NAMES[1]);
    ref.int(1000);
    expect(r.int({ matchSeed: 2, side: 1 }, 1000)).toBe(ref.int(1000));
  });
  it("save is null before a draw; load(null) clears; load restores exactly", () => {
    const r = new AgentRng();
    expect(r.save()).toBeNull();
    r.int({ matchSeed: 5, side: 1 }, 10);
    const snap = JSON.parse(JSON.stringify(r.save())) as never;
    const next = r.int({ matchSeed: 5, side: 1 }, 1000);
    const r2 = new AgentRng();
    r2.load(snap);
    expect(r2.int({ matchSeed: 5, side: 1 }, 1000)).toBe(next);
    r2.load(null);
    expect(r2.save()).toBeNull();
  });
  it("load rejects bad words", () => {
    expect(() => new AgentRng().load({ seed: 1, side: 0, words: ["x"] } as never)).toThrow(TypeError);
    expect(() => new AgentRng().load({ seed: 1, side: 0, words: 5 } as never)).toThrow(TypeError);
  });
  it("a seed change alone, or a side change alone, rebinds the stream", () => {
    const a = new AgentRng();
    a.int({ matchSeed: 1, side: 0 }, 1000);
    const refSeed = seedSfc32(2, AGENT_STREAM_NAMES[0]);
    expect(a.int({ matchSeed: 2, side: 0 }, 1000)).toBe(refSeed.int(1000));
    const b = new AgentRng();
    b.int({ matchSeed: 1, side: 0 }, 1000);
    const refSide = seedSfc32(1, AGENT_STREAM_NAMES[1]);
    expect(b.int({ matchSeed: 1, side: 1 }, 1000)).toBe(refSide.int(1000));
  });
});
