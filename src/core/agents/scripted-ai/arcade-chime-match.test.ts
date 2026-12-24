import { describe, expect, it, vi } from 'vitest';
import { TRAP_ARM_TICKS } from '../../data/arcade';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { now } from '../../sim/clock';
import { Cmd } from '../../sim/commands';
import { EventSink } from '../../sim/events';
import { createMatch } from '../../sim/match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, TRAP_TABLE, TrapF } from '../../sim/state';
import { step } from '../../sim/step';
import { Press } from '../../sim/systems/arcade/buffer';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { castTrap, stepTraps } from '../../sim/systems/arcade/trap';
import * as chime from './arcade-chime';
import { createObservationView } from '../agent';
import { ArcadeTactics } from './arcade';
import { AI_NORMAL, ZONER } from './arcade-ai';
import { SETUP } from './arcade-test-kit';

// ArcadeTactics has no constructor seam for the dark chime escape (the flag is a module constant read as a default
// argument), so the call it makes is wrapped: `rule.on` passes `on = true`, off passes false.
const rule = { on: false };
const realEscape = chime.chimeEscape;
vi.spyOn(chime, 'chimeEscape').mockImplementation((level, self, traps, pf) =>
  rule.on ? realEscape(level, self, traps, pf, true) : realEscape(level, self, traps, pf, false));

const T = (f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + f; // slot 0
const MOVES = Cmd.up | Cmd.down | Cmd.left | Cmd.right;

/**
 * Echo (side 0) plants a chime with the chime flag on in the sim (the sim's own seam), the foe (side 1, AI) stands on it for ring 1,
 * then the real stepped match runs with the foe driven by ArcadeTactics. Returns the foe's first command once ring 2 is pending and
 * the foe's distance moved over 10 ticks.
 */
function play(on: boolean): { ringPending: boolean; first: number; moved: number } {
  rule.on = on;
  const w = skipIntro(createMatch({
    ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    p1: [{ character: characterId('echo'), xp: 1 }],
    p2: [{ character: characterId('fiara'), xp: 1 }],
  }));
  const s = w.state;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0; s.x[1] = 900; s.y[1] = 360; s.dir[1] = 4; s.hp[1] = 10_000;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  castTrap(w, new EventSink(s.world[0] ?? 0), 0, false, false, false, false, false, false, true);
  for (let i = 0; i < TRAP_ARM_TICKS; i++) step(w, [0, 0]);
  s.x[1] = s.arcade[T(TrapF.x)] ?? 0; s.y[1] = s.arcade[T(TrapF.y)] ?? 0;
  stepTraps(w, new EventSink(now(s)), false, false, false, false, false, false, true); // ring 1
  const ringPending = createObservationView(w, 1).arcade?.traps.some((t) => !t.own && t.ringIn !== undefined) === true;
  const ai = new ArcadeTactics(AI_NORMAL, ZONER);
  const startX = s.x[1];
  const startY = s.y[1];
  let first = -1;
  for (let i = 0; i < 10; i++) {
    const cmd = ai.apply(createObservationView(w, 1), 1);
    if (first < 0) first = cmd;
    step(w, [0, cmd]);
  }
  return { ringPending, first, moved: Math.abs((s.x[1]) - startX) + Math.abs((s.y[1]) - startY) };
}

describe('the Arcade AI chime ring-2 escape over a stepped match (rule forced on through the chimeEscape call)', () => {
  it('flag on: a foe inside ring 2 steps out (a move command, and it moves); flag off: no escape move is issued', () => {
    const on = play(true);
    expect(on.ringPending).toBe(true);
    expect(on.first).toBe(Cmd.right); // the nearest edge of the ring-2 square from where the foe stands
    expect(on.moved).toBe(48); // pinned seeded value (re-measured at SIM_VERSION 176, 9 dmg chime)
    const off = play(false);
    expect(off.ringPending).toBe(true);
    expect(off.first & MOVES).not.toBe(Cmd.right);
  });
});
