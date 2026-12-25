import { describe, expect, it } from 'vitest';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { createMatch, type MatchSetup } from '../sim/match';
import { encodePacket, PacketFlag, type Packet } from './packet';
import { LockstepSession } from './session';
import type { Transport } from './transport';

const SETUP: MatchSetup = {
  simVersion: 1,
  seed: 0x5eed,
  flags: DEFAULT_SIM_FLAGS,
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('lavax'), xp: 20 }],
  p2: [{ character: characterId('pax'), xp: 20 }],
};

function mk(): { s: LockstepSession; inject: (p: Partial<Packet>) => void; run: (n: number) => void } {
  const inbox: Uint8Array[] = [];
  const t: Transport = { send: () => undefined, receive: () => inbox.shift() };
  const s = new LockstepSession({ world: createMatch(SETUP), side: 0, transport: t, adaptive: false, inputDelay: 0 });
  return {
    s,
    inject: (p) => { inbox.push(encodePacket({ match: 0, flags: 0, ack: 0, firstTick: 0, inputs: [], hashes: [], ...p })); },
    run: (n) => { for (let i = 0; i < n; i++) s.update(0); },
  };
}

describe('stalls during an announced pause', () => {
  it('are counted apart, up to the step that ends the stall', () => {
    const { s, inject, run } = mk();
    run(3);
    expect([s.stats.stalls, s.stats.pausedStalls]).toEqual([3, 0]);
    inject({ flags: PacketFlag.paused });
    run(5);
    expect([s.stats.stalls, s.stats.pausedStalls]).toEqual([8, 5]);
    inject({}); // the peer is back but its next input has not arrived: still the same wait
    run(2);
    expect([s.stats.stalls, s.stats.pausedStalls]).toEqual([10, 7]);
    inject({ inputs: [0] });
    run(1); // steps
    run(4); // a new wait with no pause is the link's
    expect([s.stats.stalls, s.stats.pausedStalls]).toEqual([14, 7]);
  });
});
