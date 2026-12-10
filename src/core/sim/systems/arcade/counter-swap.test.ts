import { describe, expect, it } from 'vitest';
import { METER_BAR, METER_CAST } from '../../../data/arcade';
import { COUNTER_SWAP_COST } from '../../../data/arcade-counter-swap';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ArcadeE, ArcadeT, EntityFlag, TeamField } from '../../state';
import type { SimWorld } from '../../world';
import { swapAllowed, swapSystem } from '../swap';
import { meterOf } from './meter';
import { skipIntro } from './round-testkit';

function duo(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: ['sindarosa', 'cyclonius'].map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
  };
  return skipIntro(createMatch(setup));
}

/** Hero 0 block-stunned with `bars` of meter. */
function blocked(bars: number): SimWorld {
  const w = duo();
  const s = w.state;
  s.arcade[0 * ARCADE_E + ArcadeE.blockUntil] = now(s) + 30;
  s.arcade[ARCADE_TEAM_BASE + 0 * ARCADE_T + ArcadeT.meter] = bars * METER_BAR;
  return w;
}

const tag = (w: SimWorld, on: boolean): EventSink => {
  const sink = new EventSink(now(w.state));
  swapSystem(w, [Cmd.swap1, 0], sink, on);
  return sink;
};
const benched = (w: SimWorld, id: number): boolean => ((w.state.flags[id] ?? 0) & EntityFlag.benched) !== 0;

describe('counter swap wiring (flag COUNTER_SWAP_ENABLED)', () => {
  it('flag on: a block-stunned hero with 2 bars tags out and pays the cost', () => {
    const w = blocked(2);
    const sink = tag(w, true);
    expect(benched(w, 0)).toBe(true);
    expect(benched(w, 1)).toBe(false);
    // The cost drops 2000; the partner's entrance attack is an ordinary cast and earns METER_CAST back.
    expect(meterOf(w.state, 0)).toBe(2 * METER_BAR - COUNTER_SWAP_COST + METER_CAST);
    expect(sink.events.some((e) => e.kind === SimEventKind.swapped)).toBe(true);
  });

  it('flag on: refused on the tag cooldown', () => {
    const w = blocked(2);
    w.state.teams[TeamField.swapCooldownUntil] = now(w.state) + 10;
    tag(w, true);
    expect(benched(w, 0)).toBe(false);
    expect(meterOf(w.state, 0)).toBe(2 * METER_BAR);
  });

  it('flag on: refused without the meter', () => {
    const w = blocked(1);
    tag(w, true);
    expect(benched(w, 0)).toBe(false);
    expect(meterOf(w.state, 0)).toBe(METER_BAR);
  });

  it('flag on: refused with no living bench hero', () => {
    const w = blocked(2);
    w.state.flags[1] = (w.state.flags[1] ?? 0) | EntityFlag.dead;
    tag(w, true);
    expect(benched(w, 0)).toBe(false);
    expect(meterOf(w.state, 0)).toBe(2 * METER_BAR);
  });

  it('flag on: a charging hero that is not block-stunned still cannot tag', () => {
    const w = blocked(2);
    w.state.arcade[0 * ARCADE_E + ArcadeE.blockUntil] = 0;
    w.state.arcade[0 * ARCADE_E + ArcadeE.chargeUntil] = now(w.state) + 30;
    tag(w, true);
    expect(benched(w, 0)).toBe(false);
  });

  it('flag off: refused and the state hash is unchanged', () => {
    const w = blocked(2);
    const before = hash(w.state);
    expect(swapAllowed(w, 0, 0, false)).not.toBe(0);
    tag(w, false);
    expect(hash(w.state)).toBe(before);
  });
});
