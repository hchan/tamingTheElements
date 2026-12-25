import { describe, expect, it } from 'vitest';
import { characterId } from '../../core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../core/flags';
import { LockstepSession } from '../../core/net/session';
import { createMatch, type MatchSetup } from '../../core/sim/match';
import { linkQuality } from '../../game/net/link-quality';
import { FakeNetwork, PERFECT_NET } from './fake-transport';

const SETUP: MatchSetup = {
  simVersion: 1,
  seed: 0x5eed,
  flags: DEFAULT_SIM_FLAGS,
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('lavax'), xp: 20 }],
  p2: [{ character: characterId('pax'), xp: 20 }],
};

function pair(rollbackWindow: number): { net: FakeNetwork; a: LockstepSession; b: LockstepSession; run: (ticks: number, peerUpdates?: boolean) => void } {
  const net = new FakeNetwork(3, PERFECT_NET);
  const a = new LockstepSession({ world: createMatch(SETUP), side: 0, transport: net.a, rollbackWindow });
  const b = new LockstepSession({ world: createMatch(SETUP), side: 1, transport: net.b, rollbackWindow });
  const run = (ticks: number, peerUpdates = true): void => {
    for (let i = 0; i < ticks; i++) {
      net.advance();
      a.update(0);
      if (peerUpdates) b.update(0);
    }
  };
  return { net, a, b, run };
}

describe.each([
  ['lockstep', 0],
  ['rollback', 8],
])('link grade and an announced pause (%s)', (_name, window) => {
  it('does not count ticks stalled while the opponent said their tab was hidden', () => {
    const { a, b, run } = pair(window);
    run(400);
    expect(linkQuality(4, a.stats)).toBe('good');
    b.setHidden(true);
    run(300, false); // a hidden page stops updating
    expect(a.status).toBe('remote-paused');
    expect(a.stats.stalls).toBeGreaterThan(250);
    expect(linkQuality(4, a.stats)).toBe('good');
    b.setHidden(false);
    run(400);
    expect(a.status).toBe('running');
    expect(linkQuality(4, a.stats)).toBe('good');
  });

  it('still counts ticks stalled with no pause announced, also after an earlier pause', () => {
    const { a, b, run } = pair(window);
    run(400);
    b.setHidden(true);
    run(300, false);
    b.setHidden(false);
    run(400);
    run(100, false); // the peer goes silent without a word
    expect(a.status).toBe('waiting');
    expect(linkQuality(4, a.stats)).toBe('poor');
  });
});
