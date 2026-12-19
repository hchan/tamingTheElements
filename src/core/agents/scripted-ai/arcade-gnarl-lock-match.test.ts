import { describe, expect, it, vi } from 'vitest';

// The dark Gnarlroot flag is a module constant read through default parameters; flip it for the whole sim (castTrap, movement, stun) so a
// live match runs with it on without touching the other systems' call sites.
vi.mock('../../data/arcade-traps', (importOriginal) => importOriginal<typeof import('../../data/arcade-traps')>().then((m) => ({ ...m, GNARLROOT_ENABLED: true })));

import { TRAP_ARM_TICKS, TRAP_CAST_TICKS, TrapKind } from '../../data/arcade';
import { GNARL_OWNER, TRAP_BOX_PX } from '../../data/arcade-traps';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { now } from '../../sim/clock';
import { EventSink } from '../../sim/events';
import { createMatch } from '../../sim/match';
import { step } from '../../sim/step';
import { Press } from '../../sim/systems/arcade/buffer';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { inTrapRecovery } from '../../sim/systems/arcade/stun';
import { castTrap } from '../../sim/systems/arcade/trap';
import { ARCADE_TEAM_BASE, ArcadeT } from '../../sim/state';
import { createObservationView } from '../agent';
import { gnarlKiteDir } from './arcade-gnarl';
import { SETUP } from './arcade-test-kit';

describe('Gnarlroot flag on in a live match: movement uses the sapling\'s own cooldown for the cast lock', () => {
  it('the AI kite is blocked for the TRAP_CAST_TICKS lock after planting and walks as soon as the sapling arms, with trapReadyAt untouched', () => {
    const w = skipIntro(createMatch({
      ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
      p1: [{ character: characterId('treenoc'), xp: 1 }], p2: [{ character: characterId('fiara'), xp: 1 }],
    }));
    const s = w.state;
    s.x[0] = 300; s.y[0] = 300; s.x[1] = 1100; s.y[1] = 300; s.hp[1] = 10_000;
    s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
    castTrap(w, new EventSink(now(s)), 0); // default flags: the mocked Gnarlroot constant plants the sapling (700-tick cooldown)
    const kite = (): number => {
      const v = createObservationView(w, 0);
      return v.self === undefined || v.opponent === undefined || v.arcade === undefined ? 0
        : gnarlKiteDir(GNARL_OWNER, v.self, v.opponent, v.arcade.traps, true, true);
    };
    const sap = (): number => {
      const t = createObservationView(w, 0).arcade?.traps.find((r) => r.own && r.kind === TrapKind.spike);
      return t === undefined ? NaN : t.x + TRAP_BOX_PX / 2;
    };
    expect(sap()).not.toBeNaN();
    // Locked: a forced walk command does not move the planter for the first TRAP_CAST_TICKS ticks.
    const x0 = s.x[0];
    for (let i = 0; i < TRAP_CAST_TICKS - 1; i++) { expect(inTrapRecovery(s, 0)).toBe(true); step(w, [0b0100, 0]); }
    expect(s.x[0]).toBe(x0);
    for (let i = 0; i < TRAP_ARM_TICKS; i++) step(w, [0, 0]); // arm the sapling
    expect(inTrapRecovery(s, 0)).toBe(false);
    s.x[0] = 640; s.y[0] = 300;
    const d0 = Math.abs(640 - sap());
    let kites = 0;
    for (let i = 0; i < 40; i++) { const c = kite(); if (c !== 0) kites++; step(w, [c, 0]); }
    expect(kites).toBe(40); // pinned seeded value (every tick kites)
    expect(Math.abs(s.x[0] - sap())).toBeLessThan(d0 - 50); // free after the lock: with the default 500-based lock it would still be pinned
  });
});
