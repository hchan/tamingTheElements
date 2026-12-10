import { describe, expect, it } from 'vitest';
import { TRAP_ARM_TICKS, TrapKind } from '../../data/arcade';
import { GNARL_OWNER, TRAP_BOX_PX } from '../../data/arcade-traps';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { now } from '../../sim/clock';
import { EventSink } from '../../sim/events';
import { createMatch } from '../../sim/match';
import { step } from '../../sim/step';
import { Press } from '../../sim/systems/arcade/buffer';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { castTrap } from '../../sim/systems/arcade/trap';
import { ARCADE_E, ARCADE_TEAM_BASE, ArcadeE, ArcadeT } from '../../sim/state';
import type { SimWorld } from '../../sim/world';
import { createObservationView } from '../agent';
import { gnarlKiteDir } from './arcade-gnarl';
import { SETUP } from './arcade-test-kit';

const SAP_X = 300;
const START_X = 640;
const TICKS = 60;

/** Treenoc vs Fiara, own sapling planted at SAP_X, foe far out of its reach. */
function duel(): SimWorld {
  const w = skipIntro(createMatch({
    ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    p1: [{ character: characterId('treenoc'), xp: 1 }], p2: [{ character: characterId('fiara'), xp: 1 }],
  }));
  const s = w.state;
  s.x[0] = SAP_X; s.y[0] = 300; s.x[1] = 1100; s.y[1] = 300; s.hp[1] = 10_000;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  castTrap(w, new EventSink(now(s)), 0, false, false, false, false, false, false, false, false, false, false, true);
  return w;
}

/** Steps the match, issuing the kite command with the two flags as given; returns the distance to the sapling before and after. */
function play(gnarlFlag: boolean, aiFlag: boolean): { d0: number; d1: number; kites: number; armed: boolean } {
  const w = duel();
  const s = w.state;
  for (let i = 0; i < TRAP_ARM_TICKS + 2; i++) step(w, [0, 0]); // arm the sapling
  s.x[0] = START_X; s.y[0] = 300;
  // inTrapRecovery derives the cast lock from trapReadyAt - TRAP_COOLDOWN_TICKS (500), but Gnarlroot's cooldown is 700, so the planter would not walk for ~214
  // ticks (a gap, left alone: no src edits). Clear the cooldown so the kite is observable inside the window.
  s.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt] = 0;
  const sapCentre = (): number => {
    const t = createObservationView(w, 0).arcade?.traps.find((r) => r.own && r.kind === TrapKind.spike);
    return t === undefined ? NaN : t.x + TRAP_BOX_PX / 2;
  };
  const dist = (): number => Math.abs((s.x[0] ?? 0) + (createObservationView(w, 0).self?.w ?? 0) / 2 - sapCentre());
  const d0 = dist();
  let kites = 0;
  for (let i = 0; i < TICKS; i++) {
    const view = createObservationView(w, 0);
    const cmd = view.self === undefined || view.opponent === undefined || view.arcade === undefined ? 0
      : gnarlKiteDir(GNARL_OWNER, view.self, view.opponent, view.arcade.traps, gnarlFlag, aiFlag);
    if (cmd !== 0) kites++;
    step(w, [cmd, 0]);
  }
  return { d0, d1: dist(), kites, armed: !Number.isNaN(sapCentre()) };
}

describe('the Treenoc Gnarlroot AI kite over a stepped Arcade duel (both flags passed to gnarlKiteDir)', () => {
  it('flags on: Treenoc steps back toward its armed sapling and the distance shrinks; each flag off alone: no kite, no movement', () => {
    const on = play(true, true);
    expect(on.armed).toBe(true);
    expect(on.kites).toBeGreaterThan(0);
    expect(on.d1).toBeLessThan(on.d0 - 100);
    for (const [g, a] of [[false, true], [true, false]] as const) {
      const off = play(g, a);
      expect(off.kites).toBe(0);
      expect(off.d1).toBeGreaterThanOrEqual(off.d0);
    }
  });
});
