import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { MINION_HERO_ROWS, MINIONS_DEFAULT, MINIONS_ENABLED } from '../../src/core/data/arcade-minions';
import { verifyReplayText } from '../../tools/replay-verify';

// The minion foundation is live since SIM_VERSION 184, for wispera only (Mote Swarm). `flag.on` maps every hero to row 1, to prove
// the map is what keeps the other heroes' traps. The file keeps its old name because done ideas cite it.
const flag = vi.hoisted(() => ({ on: false }));
vi.mock('../../src/core/data/arcade-minions', async (orig) => {
  const m = await orig<typeof import('../../src/core/data/arcade-minions')>();
  const all = new Proxy({}, { get: (_t, k) => (typeof k === 'string' ? 1 : undefined) });
  return new Proxy(m, { get: (t, k) => (k === 'MINIONS_DEFAULT' && flag.on ? all : (Reflect.get(t, k) as unknown)) });
});

const VERSION_TEXT = readFileSync(new URL('../../src/core/version.ts', import.meta.url), 'utf8');
const TRAPS = new URL('../fixtures/replays/arcade-traps.replay.json', import.meta.url);

describe('minion foundation is live for wispera only (archon-adept-minion-foundation)', () => {
  it('ships on with wispera as the only mapped hero, under its own version entry', () => {
    expect(MINIONS_ENABLED).toBe(true);
    expect(MINIONS_DEFAULT).toEqual(MINION_HERO_ROWS);
    expect(Object.keys(MINION_HERO_ROWS)).toEqual(['wispera']);
    expect(VERSION_TEXT).toMatch(/^ \* 184:.*Mote Swarm/m);
  });

  it('the shipped map: the arcade-traps golden (no wispera) still verifies', () => {
    flag.on = false;
    expect(verifyReplayText(readFileSync(TRAPS, 'utf8'))).toMatchObject({ ok: true });
  });

  it('every hero mapped: the same golden diverges (a minion replaces the planted trap)', () => {
    flag.on = true;
    try {
      expect(verifyReplayText(readFileSync(TRAPS, 'utf8')).ok).toBe(false);
    } finally {
      flag.on = false;
    }
  });
});
