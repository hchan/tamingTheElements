import { describe, expect, it } from 'vitest';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { createMatch, type MatchSetup } from '../sim/match';
import { encodePacket } from './packet';
import { LockstepSession } from './session';
import { DEFAULT_START_TIMEOUT_TICKS, DEFAULT_TIMEOUT_TICKS } from './session-types';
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

function mk(timeoutTicks?: number): { s: LockstepSession; input: () => void; run: (n: number) => void } {
  const inbox: Uint8Array[] = [];
  const t: Transport = { send: () => undefined, receive: () => inbox.shift() };
  const s = new LockstepSession({ world: createMatch(SETUP), side: 0, transport: t, adaptive: false, inputDelay: 0, ...(timeoutTicks === undefined ? {} : { timeoutTicks }) });
  return {
    s,
    input: () => { inbox.push(encodePacket({ match: 0, flags: 0, ack: 0, firstTick: 0, inputs: [0], hashes: [] })); },
    run: (n) => { for (let i = 0; i < n; i++) s.update(0); },
  };
}

describe('waiting for an opponent who is still loading', () => {
  it('outlasts the normal timeout, and the match then plays', () => {
    const { s, input, run } = mk();
    run(DEFAULT_TIMEOUT_TICKS * 2); // 10 s: longer than a mid-match timeout
    expect(s.status).toBe('waiting');
    input();
    run(1);
    expect(s.forfeitReason).toBeUndefined();
    expect(s.simTick).toBe(1);
  });

  it('still ends when no input ever comes', () => {
    const { s, run } = mk();
    run(DEFAULT_START_TIMEOUT_TICKS);
    expect(s.status).toBe('waiting');
    run(1);
    expect(s.forfeitReason).toBe('timeout');
  });

  it('goes back to the normal timeout once the opponent has been heard', () => {
    const { s, input, run } = mk();
    input();
    run(1);
    run(DEFAULT_TIMEOUT_TICKS);
    expect(s.forfeitReason).toBeUndefined();
    run(1);
    expect(s.forfeitReason).toBe('timeout');
  });

  it('an explicit timeoutTicks also sets the start limit', () => {
    const { s, run } = mk(20);
    run(21);
    expect(s.forfeitReason).toBe('timeout');
  });
});
