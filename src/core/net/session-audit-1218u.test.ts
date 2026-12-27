import { describe, expect, it } from "vitest";
import { characterId } from "../data/ids";
import { DEFAULT_SIM_FLAGS } from "../flags";
import { createMatch, type MatchSetup } from "../sim/match";
import { flagsFromBits } from "../flags";
import { inputMaskFor } from "../sim/commands";
import { World } from "../sim/state";
import { decodePacket, encodePacket, MAX_INPUTS_PER_PACKET, PacketFlag, type Packet } from "./packet";
import { LockstepSession, type LockstepOptions } from "./session";
import type { Transport } from "./transport";

const SETUP: MatchSetup = {
  simVersion: 1,
  seed: 0x5eed,
  flags: DEFAULT_SIM_FLAGS,
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId("lavax"), xp: 20 }],
  p2: [{ character: characterId("pax"), xp: 20 }],
};

class Wire implements Transport {
  readonly sent: Uint8Array[] = [];
  readonly inbox: Uint8Array[] = [];
  send(p: Uint8Array): void {
    this.sent.push(p);
  }
  receive(): Uint8Array | undefined {
    return this.inbox.shift();
  }
  last(): Packet {
    return decodePacket(this.sent[this.sent.length - 1] as Uint8Array) as Packet;
  }
  inject(p: Partial<Packet>): void {
    this.inbox.push(encodePacket({ match: 0, flags: 0, ack: 0, firstTick: 0, inputs: [], hashes: [], ...p }));
  }
}

function mk(o: Partial<LockstepOptions> = {}): { s: LockstepSession; w: Wire } {
  const w = new Wire();
  const s = new LockstepSession({ world: createMatch(SETUP), side: 0, transport: w, adaptive: false, ...o });
  return { s, w };
}

function run(s: LockstepSession, n: number): void {
  for (let i = 0; i < n; i++) s.update(0);
}

describe("session timeouts", () => {
  it("forfeits on the first update strictly past timeoutTicks", () => {
    const { s } = mk({ timeoutTicks: 5 });
    run(s, 5);
    expect(s.forfeitReason).toBeUndefined();
    run(s, 1);
    expect(s.forfeitReason).toBe("timeout");
    expect(s.winner).toBeNull();
    expect(s.status).toBe("forfeit");
  });

  it("peer away uses the larger of the two timeouts, and back restarts the clock only after being away", () => {
    const a = mk({ timeoutTicks: 5, peerAwayTimeoutTicks: 9 });
    a.s.setPeerAway(true);
    run(a.s, 9);
    expect(a.s.forfeitReason).toBeUndefined();
    run(a.s, 1);
    expect(a.s.forfeitReason).toBe("timeout");
    const b = mk({ timeoutTicks: 5, peerAwayTimeoutTicks: 3 });
    b.s.setPeerAway(true);
    run(b.s, 5);
    expect(b.s.forfeitReason).toBeUndefined();
    run(b.s, 1);
    expect(b.s.forfeitReason).toBe("timeout");
    const c = mk({ timeoutTicks: 5, peerAwayTimeoutTicks: 20 });
    c.s.setPeerAway(true);
    run(c.s, 10);
    c.s.setPeerAway(false);
    run(c.s, 5);
    expect(c.s.forfeitReason).toBeUndefined();
    run(c.s, 1);
    expect(c.s.forfeitReason).toBe("timeout");
    const d = mk({ timeoutTicks: 5 });
    run(d.s, 3);
    d.s.setPeerAway(false);
    run(d.s, 3);
    expect(d.s.forfeitReason).toBe("timeout");
  });

  it("a paused peer gets pauseTimeoutTicks, and resuming restarts a normal timeout", () => {
    const a = mk({ timeoutTicks: 5, pauseTimeoutTicks: 8 });
    a.w.inject({ flags: PacketFlag.paused });
    run(a.s, 8);
    expect(a.s.forfeitReason).toBeUndefined();
    expect(a.s.status).toBe("remote-paused");
    run(a.s, 1);
    expect(a.s.forfeitReason).toBe("timeout");
    const b = mk({ timeoutTicks: 5, pauseTimeoutTicks: 50 });
    b.w.inject({ flags: PacketFlag.paused });
    run(b.s, 3);
    b.w.inject({ flags: 0 });
    run(b.s, 1);
    expect(b.s.status).toBe("waiting");
    run(b.s, 5);
    expect(b.s.forfeitReason).toBeUndefined();
    run(b.s, 1);
    expect(b.s.forfeitReason).toBe("timeout");
  });
});

describe("session forfeit, delay and input intake", () => {
  it("conceding tells the peer once and names the other side the winner", () => {
    for (const side of [0, 1] as const) {
      const { s, w } = mk({ side });
      s.forfeit();
      expect(s.status).toBe("forfeit");
      expect(s.forfeitReason).toBe("conceded");
      expect(s.winner).toBe(1 - side);
      expect(w.sent.length).toBe(1);
      expect(w.last().flags).toBe(PacketFlag.forfeit);
      s.forfeit();
      expect(w.sent.length).toBe(1);
    }
  });

  it("a remote forfeit makes us the winner, and never overwrites an earlier forfeit", () => {
    for (const side of [0, 1] as const) {
      const { s, w } = mk({ side });
      w.inject({ flags: PacketFlag.forfeit });
      s.update(0);
      expect(s.forfeitReason).toBe("remote-conceded");
      expect(s.winner).toBe(side);
    }
    const { s, w } = mk();
    s.forfeit();
    w.inject({ flags: PacketFlag.forfeit });
    s.update(0);
    expect(s.forfeitReason).toBe("conceded");
    expect(s.winner).toBe(1);
  });

  it("raiseInputDelay clamps to maxInputDelay, never lowers, and pads with empty ticks before any command", () => {
    const { s } = mk({ inputDelay: 2, maxInputDelay: 4 });
    expect(s.nextStampTick).toBe(2);
    s.raiseInputDelay(10);
    expect(s.inputDelay).toBe(4);
    expect(s.nextStampTick).toBe(4);
    expect(s.stats.delayRaises).toBe(2);
    s.raiseInputDelay(1);
    expect(s.inputDelay).toBe(4);
    expect(s.stats.delayRaises).toBe(2);
    const t = mk({ inputDelay: 6, maxInputDelay: 4 });
    t.s.raiseInputDelay(9);
    expect(t.s.inputDelay).toBe(6);
  });

  it("adaptive delay rises on the fifth stall, not the fourth, and only when adaptive", () => {
    const a = mk({ adaptive: true });
    run(a.s, 4);
    expect(a.s.inputDelay).toBe(2);
    run(a.s, 1);
    expect(a.s.inputDelay).toBe(3);
    expect(a.s.stats.stalls).toBe(5);
    const b = mk({ adaptive: false });
    run(b.s, 20);
    expect(b.s.inputDelay).toBe(2);
  });

  it("stamps one masked local command per tick of lead and reports acceptance", () => {
    const { s } = mk();
    const mask = inputMaskFor(flagsFromBits(createMatch(SETUP).state.world[World.flags] ?? 0));
    const first = s.update(0xffffffff);
    expect(first.inputAccepted).toBe(true);
    expect(s.captureSnapshot().local[2]).toBe(0xffffffff & mask);
    expect(s.update(1).inputAccepted).toBe(false);
    expect(s.nextStampTick).toBe(3);
  });
});

describe("session wire behaviour", () => {
  it("counts malformed, stale and accepted packets separately; match is masked to a byte", () => {
    const { s, w } = mk({ match: 256 + 3 });
    w.inbox.push(new Uint8Array(5));
    w.inject({ match: 4 });
    w.inject({ match: 3 });
    s.update(0);
    expect(s.stats.packetsMalformed).toBe(1);
    expect(s.stats.packetsStale).toBe(1);
    expect(s.stats.packetsReceived).toBe(1);
    expect(w.last().match).toBe(3);
  });

  it("resends unacked inputs, counts them, and keeps a higher ack against a later lower one", () => {
    const { s, w } = mk();
    run(s, 2);
    expect(w.last().firstTick).toBe(0);
    expect(w.last().inputs.length).toBe(3);
    expect(s.stats.resentInputs).toBe(3);
    expect(s.stats.packetsSent).toBe(2);
    w.inject({ ack: 3 });
    s.update(0);
    expect(s.captureSnapshot().remoteAck).toBe(3);
    w.inject({ ack: 1 });
    s.update(0);
    expect(s.captureSnapshot().remoteAck).toBe(3);
    expect(w.last().firstTick).toBe(3);
    expect(w.last().inputs.length).toBe(0);
  });

  it("caps a packet at MAX_INPUTS_PER_PACKET and acks the contiguous remote frontier", () => {
    const { s, w } = mk({ timeoutTicks: 1000 });
    w.inject({ inputs: [1, 2, 3] });
    s.update(0);
    expect(w.last().ack).toBe(3);
    expect(MAX_INPUTS_PER_PACKET).toBe(64);
    run(s, 70);
    expect(w.last().inputs.length).toBeLessThanOrEqual(MAX_INPUTS_PER_PACKET);
  });

  it("batchEvery delays sends, but setHidden and the ending update send at once", () => {
    const { s, w } = mk({ batchEvery: 3, tickLimit: 1000, timeoutTicks: 2 });
    run(s, 2);
    expect(w.sent.length).toBe(0);
    s.update(0);
    expect(w.sent.length).toBe(1);
    s.setHidden(true);
    expect(w.sent.length).toBe(2);
    expect(w.last().flags).toBe(PacketFlag.paused);
    s.setHidden(false);
    expect(w.last().flags).toBe(0);
    const n = w.sent.length;
    s.update(0);
    expect(s.status).toBe("forfeit");
    expect(w.sent.length).toBe(n + 1);
  });

  it("hashes at hashInterval, ends at tickLimit with no winner, and flags a differing remote hash", () => {
    const { s, w } = mk({ hashInterval: 2, tickLimit: 4 });
    w.inject({ inputs: [0, 0, 0, 0, 0, 0, 0, 0], hashes: [{ tick: 2, hash: 12345 }] });
    run(s, 6);
    expect(s.desync).toEqual({ tick: 2, local: s.hashAt(2), remote: 12345, check: "hash" });
    expect(s.status).toBe("desync");
    expect(s.hashAt(1)).toBeUndefined();
    const b = mk({ hashInterval: 2, tickLimit: 4 });
    b.w.inject({ inputs: [0, 0, 0, 0, 0, 0, 0, 0] });
    run(b.s, 6);
    expect(b.s.status).toBe("ended");
    expect(b.s.winner).toBeNull();
    expect(b.s.simTick).toBe(4);
    expect(b.s.hashAt(2)).toBeDefined();
    expect(b.s.hashAt(3)).toBeUndefined();
    expect(b.s.hashAt(4)).toBeDefined();
  });

  it("goes silent after a batch desync", () => {
    const { s, w } = mk();
    w.inject({ ack: 99 });
    s.update(0);
    expect(s.desync?.check).toBe("batch-ack");
    s.update(0);
    s.setHidden(true);
    expect(w.sent.length).toBe(0);
  });
});

describe("session survivors of the first audit pass", () => {
  it("quiet packets do not restart the timeout, and remote inputs are masked", () => {
    const { s, w } = mk({ timeoutTicks: 5 });
    for (let i = 0; i < 5; i++) {
      w.inject({});
      s.update(0);
    }
    expect(s.forfeitReason).toBeUndefined();
    w.inject({});
    s.update(0);
    expect(s.forfeitReason).toBe("timeout");
    const m = mk();
    const mask = inputMaskFor(flagsFromBits(createMatch(SETUP).state.world[World.flags] ?? 0));
    m.w.inject({ inputs: [0xffffffff] });
    m.s.update(0);
    expect(m.s.captureSnapshot().remote[0]).toBe(0xffffffff & mask);
  });

  it("a forfeit flag after the match ended changes nothing; lag and local trimming follow acks", () => {
    const { s, w } = mk({ tickLimit: 2 });
    w.inject({ inputs: [0, 0, 0, 0] });
    run(s, 3);
    expect(s.status).toBe("ended");
    w.inject({ flags: PacketFlag.forfeit });
    s.update(0);
    expect(s.forfeitReason).toBeUndefined();
    expect(s.status).toBe("ended");
    const l = mk();
    run(l.s, 5);
    expect(l.s.stats.maxLagTicks).toBe(4);
    const t = mk({ hashInterval: 50, timeoutTicks: 1000 });
    t.s.update(0);
    t.w.inject({ ack: 1, inputs: new Array<number>(60).fill(0) });
    run(t.s, 45);
    expect(t.s.simTick).toBe(45);
    expect(t.s.captureSnapshot().firstTick).toBe(0);
  });

  it("default hash interval is 50 ticks; rollback hashes a tick as soon as it is confirmed", () => {
    const d = mk({ timeoutTicks: 1000 });
    d.w.inject({ inputs: new Array<number>(60).fill(0) });
    run(d.s, 52);
    expect(d.s.hashAt(50)).toBeDefined();
    expect(d.s.hashAt(1)).toBeUndefined();
    const r = mk({ rollbackWindow: 4, hashInterval: 2 });
    r.w.inject({ inputs: new Array<number>(10).fill(0) });
    run(r.s, 2);
    expect(r.s.simTick).toBe(2);
    expect(r.s.hashAt(2)).toBeDefined();
    expect(r.s.hashAt(1)).toBeUndefined();
  });
});
