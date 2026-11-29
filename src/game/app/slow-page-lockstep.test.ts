import { describe, expect, it } from 'vitest';
import { characterId, createMatch, DEFAULT_SIM_FLAGS, LockstepSession, type MatchSetup } from '../../core';
import { FixedStepDriver } from '../loop/fixed-step-driver';
import { botScripts } from '../../testing/net/net-match';
import { createFakePair, type NetConditions } from '../../testing/net/fake-transport';

const SETUP: MatchSetup = {
  simVersion: 1,
  seed: 0x5eed,
  flags: DEFAULT_SIM_FLAGS,
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('lavax'), xp: 20 }],
  p2: [{ character: characterId('pax'), xp: 20 }],
};
const LIMIT = 300;
const SCRIPT = botScripts(SETUP, LIMIT + 200);
const NET: NetConditions = { latency: 1, jitter: 0, loss: 0, duplicate: 0, reorder: 0, reorderDelay: 0 };

interface Outcome {
  readonly ms: number;
  readonly statuses: string[];
  readonly reasons: (string | undefined)[];
}

/**
 * Two pages in one browser, each with the real FixedStepDriver (virtual clock, net advanced every ms). Page 0 renders
 * every 16 ms, page 1 every `slowFrameMs` (a software-rendered page starved of CPU).
 */
function run(slowFrameMs: number): Outcome {
  const worlds = [createMatch(SETUP), createMatch(SETUP)] as const;
  const net = createFakePair(7, NET);
  const mk = (side: 0 | 1): LockstepSession =>
    new LockstepSession({ world: worlds[side], side, transport: side === 0 ? net.a : net.b, tickLimit: LIMIT, adaptive: false, inputDelay: 4 });
  const s = [mk(0), mk(1)] as const;
  let now = 0;
  const mkDriver = (side: 0 | 1): FixedStepDriver =>
    new FixedStepDriver({ now: () => now, tick: () => { const ses = s[side]; ses.update(SCRIPT[side][ses.nextStampTick] ?? 0); } });
  const drivers = [mkDriver(0), mkDriver(1)] as const;
  const period = [16, slowFrameMs] as const;
  const next = [16, slowFrameMs];
  const done = (): boolean => s.every((x) => x.status === 'ended');
  for (; now < 120_000 && !done(); now++) {
    net.advance();
    for (const side of [0, 1] as const) {
      if (now >= (next[side] ?? 0)) {
        drivers[side].frame(now);
        next[side] = now + period[side];
      }
    }
  }
  return { ms: now, statuses: s.map((x) => x.status), reasons: s.map((x) => x.forfeitReason) };
}

describe('two pages, one rendering slowly (live-browser-match-stalls)', () => {
  it('both pages at about 60 fps finish a 300-tick match in about 6 s', () => {
    const r = run(16);
    expect(r.statuses).toEqual(['ended', 'ended']);
    expect(r.ms).toBeLessThan(8000);
  });

  // Characterization: MAX_STEPS_PER_FRAME (5) caps a page at 5 ticks per rendered frame, so a page at 1 fps runs 5 ticks/s
  // and drags the peer with it: 300 ticks take about 60 s (the live browser run measured about 58 s). It ends, no timeout.
  it('one page at 1 fps drags a 300-tick match to about 60 s, without a timeout', () => {
    const r = run(1000);
    expect(r.ms).toBeGreaterThan(55_000);
    expect(r.ms).toBeLessThan(65_000);
    expect(r.reasons).toEqual([undefined, undefined]);
  });

  it('one page at 2 fps takes about 30 s', () => {
    const r = run(500);
    expect(r.ms).toBeGreaterThan(27_000);
    expect(r.ms).toBeLessThan(33_000);
  });
});
