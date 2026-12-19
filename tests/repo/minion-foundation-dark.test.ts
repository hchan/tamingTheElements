import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { MINIONS_ENABLED, NO_MINIONS } from '../../src/core/data/arcade-minions';
import { SIM_VERSION } from '../../src/core/version';
import { verifyReplayText } from '../../tools/replay-verify';

// The minion map is every hero on row 1 when the flag is on: proves the flag (not the empty map) is the gate.
const flag = vi.hoisted(() => ({ on: false }));
vi.mock('../../src/core/data/arcade-minions', async (orig) => {
  const m = await orig<typeof import('../../src/core/data/arcade-minions')>();
  const all = new Proxy({}, { get: (_t, k) => (typeof k === 'string' ? 1 : undefined) });
  return new Proxy(m, { get: (t, k) => (k === 'MINIONS_DEFAULT' && flag.on ? all : (Reflect.get(t, k) as unknown)) });
});

const TRAPS = new URL('../fixtures/replays/arcade-traps.replay.json', import.meta.url);

describe('minion foundation stays dark (archon-adept-minion-foundation)', () => {
  it('ships off with the version unchanged and no hero rows', () => {
    expect(MINIONS_ENABLED).toBe(false);
    expect(Object.keys(NO_MINIONS)).toHaveLength(0);
    expect(SIM_VERSION).toBe(168); // 167: Magma Vent go-live, 168: magic M2a (archon-magic-resource); neither is the minion foundation
  });

  it('flag off: the arcade-traps golden still verifies', () => {
    flag.on = false;
    expect(verifyReplayText(readFileSync(TRAPS, 'utf8'))).toMatchObject({ ok: true });
  });

  it('flag on: the same golden diverges (a minion replaces the planted trap)', () => {
    flag.on = true;
    try {
      expect(verifyReplayText(readFileSync(TRAPS, 'utf8')).ok).toBe(false);
    } finally {
      flag.on = false;
    }
  });
});
