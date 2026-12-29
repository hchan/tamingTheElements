import { describe, expect, it } from 'vitest';
import { GEM_BUFF_TICKS, GEM_QUAKE_STUN_TICKS, GemEarth } from '../../../data/gems';
import { STUN_IMMUNE_TICKS } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { createMatch } from '../../match';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, GEM_T, GEM_TEAM_BASE, GemT } from '../../state';
import { step } from '../../step';
import { skipIntro } from './round-testkit';

/** The foe's stun ended `ago` ticks before a Quake step dash ends next to it: returns the stun ticks the Quake wrote. */
function quakeAfter(ago: number): number {
  const w = skipIntro(createMatch({
    simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('rokcore'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  }, true));
  const s = w.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 3;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 500; s.y[0] = 300; s.x[1] = 580; s.y[1] = 300;
  s.gems[GEM_TEAM_BASE + 0 * GEM_T + GemT.active] = GemEarth.quake + 1;
  s.gems[GEM_TEAM_BASE + 0 * GEM_T + GemT.until] = now(s) + GEM_BUFF_TICKS;
  for (let t = 0; t < 40; t++) step(w, [0, 0]); // room for a stun that ended in the past
  const dashEnd = now(s) + 3;
  const stunEnded = dashEnd - ago;
  s.arcade[1 * ARCADE_E + ArcadeE.stunUntil] = stunEnded;
  s.arcade[0 * ARCADE_E + ArcadeE.dashUntil] = dashEnd;
  for (let t = 0; t < 4; t++) step(w, [0, 0]);
  const until = s.arcade[1 * ARCADE_E + ArcadeE.stunUntil] ?? 0;
  return until === stunEnded ? 0 : until - dashEnd;
}

describe('Quake step obeys the stun-immune window', () => {
  it('starts no stun on a foe whose last stun ended under STUN_IMMUNE_TICKS ago', () => {
    expect(quakeAfter(10)).toBe(0);
  });

  it('staggers again once the window has passed', () => {
    expect(quakeAfter(STUN_IMMUNE_TICKS)).toBe(GEM_QUAKE_STUN_TICKS);
  });
});
