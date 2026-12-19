import { describe, expect, it } from 'vitest';
import { METER_MAX } from '../../../data/arcade';
import { SNAPBACK_COST, SNAPBACK_RECOVERY_TICKS } from '../../../data/arcade-snapback';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink } from '../../events';
import { createMatch } from '../../match';
import { ARCADE_E, ARCADE_TEAM_BASE, ArcadeE, ArcadeT, EntityFlag, TEAM_STRIDE, TeamField } from '../../state';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';
import { forceSnapback } from './snapback';

function duel(meter: number): SimWorld {
  const w = skipIntro(createMatch({
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: ['sindarosa', 'cyclonius'].map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
  }));
  w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = Math.min(meter, METER_MAX);
  return w;
}
const fire = (w: SimWorld): boolean => forceSnapback(w, new EventSink(now(w.state)), 0, true);
const meter = (w: SimWorld): number => w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] ?? 0;

describe('snapback audit', () => {
  it('fires at exactly the cost: spends it, benches the victim, locks the attacker', () => {
    const w = duel(SNAPBACK_COST);
    expect(fire(w)).toBe(true);
    expect(meter(w)).toBe(0);
    expect(w.state.teams[TEAM_STRIDE + TeamField.activeSlot]).toBe(1);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.supportCastUntil]).toBe(now(w.state) + SNAPBACK_RECOVERY_TICKS);
  });
  it('refuses one point under the cost and changes nothing', () => {
    const w = duel(SNAPBACK_COST - 1);
    expect(fire(w)).toBe(false);
    expect(meter(w)).toBe(SNAPBACK_COST - 1);
    expect(w.state.teams[TEAM_STRIDE + TeamField.activeSlot]).toBe(0);
  });
  it('leaves the victim team swap cooldown as it was', () => {
    const w = duel(SNAPBACK_COST);
    const i = TEAM_STRIDE + TeamField.swapCooldownUntil;
    w.state.teams[i] = 12345;
    expect(fire(w)).toBe(true);
    expect(w.state.teams[i]).toBe(12345);
  });
  it('is refused with no living bench hero, or with the attacker team wiped', () => {
    const w = duel(SNAPBACK_COST);
    w.state.flags[3] = (w.state.flags[3] ?? 0) | EntityFlag.dead;
    expect(fire(w)).toBe(false);
    const v = duel(SNAPBACK_COST);
    v.state.flags[0] = (v.state.flags[0] ?? 0) | EntityFlag.dead;
    v.state.flags[1] = (v.state.flags[1] ?? 0) | EntityFlag.dead;
    expect(fire(v)).toBe(false);
    expect(meter(v)).toBe(SNAPBACK_COST);
  });
});
