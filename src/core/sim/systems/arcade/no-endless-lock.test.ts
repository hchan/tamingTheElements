import { describe, expect, it } from 'vitest';
import { COMBO_STUN_CAP_TICKS } from '../../../data/arcade';
import { CHARACTERS } from '../../../data/characters';
import { characterId, type CharacterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { createMatch } from '../../match';
import { ARCADE_E, ArcadeE } from '../../state';
import { step } from '../../step';
import { skipIntro } from './round-testkit';

// docs/FUN-DESIGN.md 2.3: the juggle limit and the combo stun cap "together rule out infinites". Every hero mashes its
// two casts, pressing as fast as a fresh edge allows, on a passive foe held right next to it for 16 s.
const LOOPS: Readonly<Record<string, readonly number[]>> = {
  primary: [Cmd.primary, 0],
  secondary: [Cmd.secondary, 0],
  both: [Cmd.primary, 0, Cmd.secondary, 0],
};

/** The longest run of game ticks the foe spends stunned, with the foe put back `gap` px in front every free tick. */
function longestStun(hero: CharacterId, loop: readonly number[], gap: number): number {
  const w = skipIntro(createMatch({
    simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: hero, xp: 0 }],
    p2: [{ character: characterId('pax'), xp: 0 }],
  }));
  const s = w.state;
  s.x[0] = 800; s.y[0] = 300; s.dir[0] = 0;
  let longest = 0;
  let from = -1;
  for (let t = 0; t < 800; t++) {
    s.hp[1] = s.maxHp[1] ?? 0;
    const stunned = (s.arcade[1 * ARCADE_E + ArcadeE.stunUntil] ?? 0) > now(s);
    if (!stunned) {
      from = -1;
      s.x[1] = s.x[0] + (s.w[0] ?? 0) + gap;
      s.y[1] = s.y[0];
    } else {
      if (from < 0) from = now(s);
      longest = Math.max(longest, now(s) - from);
    }
    step(w, [loop[t % loop.length] ?? 0, 0]);
  }
  return longest;
}

describe('no endless lock', () => {
  it('no hero keeps a foe stunned past the combo stun cap by mashing its casts', () => {
    const over: string[] = [];
    let seen = 0;
    for (const c of CHARACTERS) {
      for (const [name, loop] of Object.entries(LOOPS)) {
        for (const gap of [4, 60]) {
          const ticks = longestStun(c.id, loop, gap);
          seen = Math.max(seen, ticks);
          if (ticks > COMBO_STUN_CAP_TICKS) over.push(`${String(c.id)} ${name} ${String(gap)}px: ${String(ticks)}`);
        }
      }
    }
    expect(over).toEqual([]);
    expect(seen).toBeGreaterThan(0); // the casts did connect
  }, 240_000);
});
