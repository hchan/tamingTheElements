import { describe, expect, it } from 'vitest';
import { collectCommands } from '../../src/core/agents/agent';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { createMatch } from '../../src/core/sim/match';
import { cooldownIdx } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { RACES, makeAgent } from '../../tools/sim/run-match';

/** Counts how often each ability slot of `race` (team 0) gets a cooldown booked while playing every other race. */
function slotUses(race: string): [number, number] {
  const uses: [number, number] = [0, 0];
  for (const foe of RACES) {
    if (foe === race) continue;
    const world = createMatch({
      simVersion: 0, seed: 1, flags: DEFAULT_SIM_FLAGS, chapter: 1, difficulty: 1,
      p1: [{ character: characterId(race), xp: 0 }], p2: [{ character: characterId(foe), xp: 0 }],
    });
    const agents = [makeAgent('scripted', race), makeAgent('scripted', foe)] as const;
    const s = world.state;
    const last = [0, 0];
    for (let t = 0; t < 3000 && (s.hp[0] ?? 0) > 0 && (s.hp[1] ?? 0) > 0; t++) {
      step(world, collectCommands(world, agents));
      for (const slot of [0, 1] as const) {
        const cd = s.abil[cooldownIdx(0, slot)] ?? 0;
        if (cd !== last[slot]) uses[slot]++;
        last[slot] = cd;
      }
    }
  }
  return uses;
}

const EXPECTED: Record<string, [number, number]> = {
  curomo: [43, 12], cyclonius: [16, 146], echo: [15, 21], fiara: [10, 131], ishimi: [6, 54], lavax: [83, 11],
  morblass: [13, 101], pax: [13, 34], rokcore: [9, 91], sindarosa: [50, 10], treenoc: [17, 65], wispera: [50, 21],
};

describe("scripted agent cooldown bookings, exact (audit 1218x)", () => {
  it("covers every race", () => {
    expect([...RACES].sort()).toEqual(Object.keys(EXPECTED).sort());
  });
  it.each(Object.entries(EXPECTED))("%s books [primary, secondary] cooldown changes", (race, want) => {
    expect(slotUses(race)).toEqual(want);
  });
});
