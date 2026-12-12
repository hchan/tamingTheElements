import { describe, expect, it, vi } from 'vitest';
import { TrapKind } from '../../src/core/data/arcade';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { createMatch } from '../../src/core/sim/match';
import { step } from '../../src/core/sim/step';
import { ARCADE_WORLD_BASE, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF } from '../../src/core/sim/state';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { createObservationView } from '../../src/core/agents/agent';
import { ArcadeTactics } from '../../src/core/agents/scripted-ai/arcade';
import { AI_NORMAL, ZONER } from '../../src/core/agents/scripted-ai/arcade-ai';
import * as rules from '../../src/core/agents/scripted-ai/arcade-minion';
import { SETUP } from '../../src/core/agents/scripted-ai/arcade-test-kit';

// Ember Flutter pinned off: the minion rule is tested alone; the live Ember Flutter rule (SIM_VERSION 156) would also plant for fiara.
vi.mock('../../src/core/data/arcade-traps', (orig) => orig<typeof import('../../src/core/data/arcade-traps')>().then((m) => ({ ...m, EMBER_FLUTTER_ENABLED: false })));

// The minion map is every hero on row 1 when `map.on` (the Proxy pattern of tests/repo/minion-foundation-dark.test.ts).
const map = vi.hoisted(() => ({ on: false }));
vi.mock('../../src/core/data/arcade-minions', async (orig) => {
  const m = await orig<typeof import('../../src/core/data/arcade-minions')>();
  const all = new Proxy({}, { get: (_t, k) => (typeof k === 'string' ? 1 : undefined) });
  return new Proxy(m, { get: (t, k) => (k === 'MINIONS_DEFAULT' && map.on ? all : (Reflect.get(t, k) as unknown)) });
});

const TICKS = 120;
const FOE_DX = 160;

/** Fiara (side 0, AI) vs an idle Rokcore FOE_DX px away; returns the tick of the first kind-6 entry (-1 none). */
function play(on: boolean, ruleOn = true): number {
  map.on = on;
  const spy = ruleOn ? undefined : vi.spyOn(rules, 'minionPlantWanted').mockReturnValue(false);
  try {
    const w = skipIntro(createMatch({
      ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
      p1: [{ character: characterId('fiara'), xp: 1 }],
      p2: [{ character: characterId('rokcore'), xp: 1 }],
    }));
    const s = w.state;
    s.x[0] = 400; s.y[0] = 300; s.x[1] = 400 + FOE_DX; s.y[1] = 300; s.hp[0] = 10_000; s.hp[1] = 10_000;
    const ai = new ArcadeTactics(AI_NORMAL, ZONER);
    for (let i = 0; i < TICKS; i++) {
      step(w, [ai.apply(createObservationView(w, 0), 0), 0]);
      for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
        if (s.arcade[ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + TrapF.kind] === TrapKind.minion) return i;
      }
    }
    return -1;
  } finally {
    spy?.mockRestore();
    map.on = false;
  }
}

describe('the Arcade AI minion plant over a stepped 1v1 match', () => {
  it('map on: a minion appears within the window', () => {
    const at = play(true);
    expect(at).toBeGreaterThanOrEqual(0);
    expect(at).toBeLessThan(TICKS);
  });
  it('map on, rule forced false: none', () => { expect(play(true, false)).toBe(-1); });
  it('map off: none', () => { expect(play(false)).toBe(-1); });
});
