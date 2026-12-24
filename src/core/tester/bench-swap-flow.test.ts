import { describe, expect, it } from 'vitest';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { Cmd, NO_COMMAND } from '../sim/commands';
import { createMatch, type MatchSetup } from '../sim/match';
import { TeamField, World } from '../sim/state';
import { step } from '../sim/step';
import { SWAP_COOLDOWN_TICKS } from '../sim/systems/swap';
import { applyTickCheats, benchRows } from './cheats';

// Moved from the tester-mode e2e (swap away from a wounded hero, benched health rises to its rest cap, swap back keeps it,
// the 5 s cooldown blocks a third swap, Instant swap lifts it), now stepped in the sim without a browser.
const idle = [NO_COMMAND, NO_COMMAND] as const;
const hero = { character: characterId('pax'), xp: 1 };
const setup: MatchSetup = {
  simVersion: 1,
  seed: 7,
  flags: { ...DEFAULT_SIM_FLAGS, testerCapture: true },
  chapter: 1,
  difficulty: 1,
  p1: [hero, { character: characterId('lavax'), xp: 1 }, hero],
  p2: [hero, hero],
};
const activeId = (w: ReturnType<typeof createMatch>): number => benchRows(w, 0).find((r) => r.active)?.id ?? -1;

describe('tester bench swap flow', () => {
  it('a wounded hero swapped out heals up to 60% (half the gap), monotonically, and returns with that health', () => {
    const w = createMatch(setup);
    const wounded = benchRows(w, 0).find((r) => r.active);
    if (!wounded) throw new Error('no active hero');
    w.state.hp[wounded.id] = wounded.maxHp * 0.2;
    step(w, [Cmd.swap1, 0]);
    expect(activeId(w)).not.toBe(wounded.id);
    const benched = benchRows(w, 0).find((r) => r.id === wounded.id);
    expect(benched?.active).toBe(false);
    expect(benched?.hp).toBeCloseTo(wounded.maxHp * 0.2, 5);
    expect(benched?.restCap).toBeCloseTo(wounded.maxHp * 0.6, 5);

    const samples = [benched?.hp ?? 0];
    for (let i = 0; i < 90; i++) {
      for (let k = 0; k < 50; k++) step(w, idle);
      samples.push(w.state.hp[wounded.id] ?? 0);
    }
    for (let i = 1; i < samples.length; i++) expect(samples[i]).toBeGreaterThanOrEqual(samples[i - 1] ?? 0);
    expect(samples[10]).toBeGreaterThan(samples[0] ?? 0);
    expect(samples.at(-1)).toBeCloseTo(wounded.maxHp * 0.6, 5);
    expect(Math.max(...samples)).toBeLessThanOrEqual(wounded.maxHp * 0.6 + 1e-9);
    expect(benchRows(w, 0).find((r) => r.id === wounded.id)?.hp).toBeCloseTo(wounded.maxHp * 0.6, 5);

    // Swap back (the 5 s cooldown has long run out): the healed hero returns at the recovered health, then the cooldown applies.
    step(w, [Cmd.swap1, 0]);
    expect(activeId(w)).toBe(wounded.id);
    expect(w.state.hp[wounded.id]).toBeCloseTo(wounded.maxHp * 0.6, 5);
    expect(w.state.teams[TeamField.swapCooldownUntil] ?? 0).toBeGreaterThan((w.state.world[World.tick] ?? 0));
    step(w, [Cmd.swap1, 0]);
    expect(activeId(w)).toBe(wounded.id);
    expect((w.state.teams[TeamField.swapCooldownUntil] ?? 0) - (w.state.world[World.tick] ?? 0)).toBeLessThanOrEqual(SWAP_COOLDOWN_TICKS);
  });

  it('Instant swap lets two swaps land on consecutive ticks', () => {
    const w = createMatch(setup);
    const first = activeId(w);
    applyTickCheats(w, { godMode: false, instantSwap: true });
    step(w, [Cmd.swap1, 0]);
    const second = activeId(w);
    expect(second).not.toBe(first);
    applyTickCheats(w, { godMode: false, instantSwap: true });
    step(w, [Cmd.swap1, 0]);
    expect(activeId(w)).not.toBe(second);
  });
});
