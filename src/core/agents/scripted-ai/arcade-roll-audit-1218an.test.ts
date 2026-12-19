import { describe, expect, it, vi } from 'vitest';
import { RoundPhase } from '../../data/arcade';
import { Cmd } from '../../sim/commands';
import { EntityFlag } from '../../sim/state';
import type { ArcadeView, FighterView, ObservationView, ShotView } from '../agent';
import { AI_EASY, AI_HARD, AI_NORMAL } from './arcade-ai-knobs';
import { roll } from './arcade-roll';

vi.mock('../../data/arcade', (orig) => orig<typeof import('../../data/arcade')>().then((m) => ({ ...m, ROLL_ENABLED: true })));
vi.mock('./arcade-ai-knobs', (orig) => orig<typeof import('./arcade-ai-knobs')>().then((m) => ({ ...m, ARCADE_AI_ROLL_ON: true })));


const fv = (x: number, y = 0, flags = 0): FighterView => ({ id: 0, x, y, w: 80, h: 80, hp: 100, maxHp: 100, flags, alive: true });
const arc = (over: Partial<ArcadeView> = {}, shots: readonly ShotView[] = []): ArcadeView =>
  ({ phase: RoundPhase.fight, dashIn: 0, selfStun: 0, selfRooted: 0, superActive: false, running: false, shots, ...over }) as unknown as ArcadeView;
const view = (opp: FighterView, self = fv(0)): ObservationView => ({ side: 0, tick: 0, self, opponent: opp, cooldowns: [0, 0, 0, 0], matchSeed: 1 });
const RIGHT = Cmd.dash | Cmd.right;

describe('roll (flags forced on)', () => {
  it('rolls toward the foe, replacing movement bits, at gap exactly ROLL_TRIGGER_PX (90) and not 1 px past', () => {
    expect(roll(AI_NORMAL, view(fv(170)), arc(), Cmd.up)).toBe(RIGHT);
    expect(roll(AI_HARD, view(fv(170)), arc(), Cmd.left | Cmd.down)).toBe(RIGHT);
    expect(roll(AI_NORMAL, view(fv(171)), arc(), Cmd.up)).toBe(Cmd.up);
    expect(roll(AI_NORMAL, view(fv(-170)), arc(), 0)).toBe(Cmd.dash | Cmd.left);
    expect(roll(AI_NORMAL, view(fv(-171)), arc(), 0)).toBe(0);
  });

  it('needs Normal or Hard, a foe off the same x centre, and lane within 80 px', () => {
    expect(roll(AI_EASY, view(fv(170)), arc(), 0)).toBe(0);
    expect(roll(AI_NORMAL, view(fv(0, 40)), arc(), 0)).toBe(0);
    expect(roll(AI_NORMAL, view(fv(170, 80)), arc(), 0)).toBe(RIGHT);
    expect(roll(AI_NORMAL, view(fv(170, -80)), arc(), 0)).toBe(RIGHT);
    expect(roll(AI_NORMAL, view(fv(170, 81)), arc(), 0)).toBe(0);
    expect(roll(AI_NORMAL, view(fv(170, -81)), arc(), 0)).toBe(0);
    expect(roll(AI_NORMAL, { ...view(fv(170)), opponent: undefined }, arc(), 0)).toBe(0);
    expect(roll(AI_NORMAL, { ...view(fv(170)), self: undefined }, arc(), 0)).toBe(0);
  });

  it('is left alone out of the fight, on dash cooldown, stunned, rooted, in a super, running or frozen', () => {
    const v = view(fv(170));
    expect(roll(AI_NORMAL, v, arc({ phase: RoundPhase.fight + 1 }), 0)).toBe(0);
    expect(roll(AI_NORMAL, v, arc({ dashIn: 1 }), 0)).toBe(0);
    expect(roll(AI_NORMAL, v, arc({ selfStun: 1 }), 0)).toBe(0);
    expect(roll(AI_NORMAL, v, arc({ selfRooted: 1 }), 0)).toBe(0);
    expect(roll(AI_NORMAL, v, arc({ superActive: true }), 0)).toBe(0);
    expect(roll(AI_NORMAL, v, arc({ running: true }), 0)).toBe(0);
    expect(roll(AI_NORMAL, view(fv(170), fv(0, 0, EntityFlag.frozen)), arc(), 0)).toBe(0);
    expect(roll(AI_NORMAL, v, arc({ running: undefined }), 0)).toBe(RIGHT);
  });

  it('keeps a command that presses attack, guard, super, charge, trap or run', () => {
    for (const c of [Cmd.guard, Cmd.super, Cmd.charge, Cmd.trap, Cmd.run, Cmd.primary, Cmd.secondary]) {
      expect(roll(AI_NORMAL, view(fv(170)), arc(), c | Cmd.up)).toBe(c | Cmd.up);
    }
  });

  it('holds off only for a shot that lands within 40 ticks', () => {
    const shot = (x: number): ShotView => ({ x, y: 0, w: 10, h: 10, vx: -10, vy: 0 });
    expect(roll(AI_NORMAL, view(fv(170)), arc({}, [shot(470)]), 0)).toBe(0);
    expect(roll(AI_NORMAL, view(fv(170)), arc({}, [shot(480)]), 0)).toBe(RIGHT);
  });
});
