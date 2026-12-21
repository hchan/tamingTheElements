import { afterEach, describe, expect, it, vi } from 'vitest';
import { CcKind, QUICK_RISE_WINDOW_TICKS, TRAP_BOX_PX, TrapKind, arcadePlayfield } from '../data/arcade';
import { ASSIST_COOLDOWN_TICKS } from '../data/arcade-assist';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { Cmd } from '../sim/commands';
import { createMatch, type MatchSetup } from '../sim/match';
import { AssistPhase } from '../sim/state';
import { step } from '../sim/step';
import { skipIntro } from '../sim/systems/arcade/round-testkit';
import { AgentRng } from './agent-rng';
import type { ArcadeView, ObservationView } from './agent';
import { assistObservation } from './observation-assist';
import { RandomBot } from './random-bot';
import { AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_FATIGUE_FLOOR_PM, ARCADE_AI_KNOBS, fatigueScale } from './scripted-ai/arcade-ai-knobs';
import { ccEscape } from './scripted-ai/arcade-ai-cc';
import { CHIME_RING2_HALF_PX, chimeEscape } from './scripted-ai/arcade-chime';
import { footsieStep, FOOTSIE_JITTER_MIN_PX, FOOTSIE_PUNISH_PX, FOOTSIE_RANGED_IN_PX, type FootsieCtx } from './scripted-ai/arcade-footsies';
import { ARCADE_AI_ZONE_HOLD_PX } from './scripted-ai/arcade-ai';
import { GEM_AI_ARRIVE_PX, GEM_AI_THREAT_PX, gemThreat, gemWalk } from './scripted-ai/arcade-gems';
import { kitUse } from './scripted-ai/arcade-kit';
import { FRESH, Mem, type Memory } from './scripted-ai/arcade-memory';
import { ARCADE_AI_STALE_TICKS } from './scripted-ai/arcade-steer';
import { FREE, fighter, view } from './scripted-ai/arcade-test-kit';

// Probes added after hand-mutating helpers (flip a condition or constant) and finding the sibling tests still green.

describe('Hard ease helpers with the flag off (Hard ease went live at SIM_VERSION 172, so the flag is mocked off)', () => {
  afterEach(() => {
    vi.doUnmock('./scripted-ai/arcade-ai-knobs');
    vi.resetModules();
  });
  it('follow the plain knob rows and floors, as fatigueScale does', () => {
    vi.resetModules();
    vi.doMock('./scripted-ai/arcade-ai-knobs', (orig) => orig<typeof import('./scripted-ai/arcade-ai-knobs')>().then((k) => ({ ...k, ARCADE_AI_HARD_EASE_ON: false })));
    return import('./scripted-ai/arcade-ai-ease').then((ease) => {
    for (const lvl of [AI_EASY, AI_NORMAL, AI_HARD] as const) {
      expect(ease.knobsFor(lvl)).toEqual(ARCADE_AI_KNOBS[lvl]);
      expect(ease.fatigueFloor(lvl)).toBe(ARCADE_AI_FATIGUE_FLOOR_PM[lvl]);
      for (const n of [0, 1, 2, 3, 10]) expect(ease.easedFatigueScale(lvl, n)).toBe(fatigueScale(lvl, n));
    }
    expect(ease.easedFatigueScale(AI_NORMAL, 2)).toBe(760);
    expect(ease.easedFatigueScale(AI_HARD, 20)).toBe(400);
    });
  });
});

describe('ccEscape', () => {
  it('a downed Hard hero presses Dash at the last tick of the quick-rise window, and not after', () => {
    const at = (age: number) => ccEscape(AI_HARD, { ...FREE, selfCc: { kind: CcKind.downed, left: 30, age } });
    expect(at(QUICK_RISE_WINDOW_TICKS)).toBe(Cmd.dash);
    expect(at(QUICK_RISE_WINDOW_TICKS + 1)).toBe(-1);
  });
});

describe('gem walk edges', () => {
  const me = fighter(200, 300);
  const far = fighter(1200, 300);
  it('stops steering exactly at the arrive distance, on either side', () => {
    const right = view({ gems: [{ x: 240 + GEM_AI_ARRIVE_PX, y: 340 }] }, 0, me, far);
    expect(gemWalk(AI_NORMAL, right, right.arcade as ArcadeView, Cmd.up)).toBe(Cmd.up);
    const left = view({ gems: [{ x: 240 - GEM_AI_ARRIVE_PX, y: 340 }] }, 0, me, far);
    expect(gemWalk(AI_NORMAL, left, left.arcade as ArcadeView, Cmd.up)).toBe(Cmd.up);
    const off = view({ gems: [{ x: 240 + GEM_AI_ARRIVE_PX + 1, y: 340 }] }, 0, me, far);
    expect(gemWalk(AI_NORMAL, off, off.arcade as ArcadeView, 0)).toBe(Cmd.right);
  });
  it('a foe or a shot exactly the threat distance away on either axis is a threat; one px more is not', () => {
    expect(gemThreat(me, fighter(200 + GEM_AI_THREAT_PX, 300), FREE)).toBe(true);
    expect(gemThreat(me, fighter(200 + GEM_AI_THREAT_PX + 1, 300), FREE)).toBe(false);
    expect(gemThreat(me, fighter(200, 300 + GEM_AI_THREAT_PX), FREE)).toBe(true);
    expect(gemThreat(me, fighter(200, 300 + GEM_AI_THREAT_PX + 1), FREE)).toBe(false);
  });
  it('a tie between two gems goes to the first listed', () => {
    const v = view({ gems: [{ x: 340, y: 340 }, { x: 140, y: 340 }] }, 0, me, far);
    expect(gemWalk(AI_NORMAL, v, v.arcade as ArcadeView, 0)).toBe(Cmd.right);
  });
});

describe('footsieStep edges', () => {
  const box = (x: number, y = 0) => ({ x, y, w: 40, h: 40 });
  const ctx = (over: Partial<FootsieCtx> = {}): FootsieCtx => ({ tick: 3, prevCmd: 0, ranged: false, punishable: false, ...over });
  it('punishes at exactly the punish distance', () => {
    expect(footsieStep(box(0), box(FOOTSIE_PUNISH_PX), 0, ctx({ punishable: true }))).toBe(Cmd.right | Cmd.primary);
    expect(footsieStep(box(0), box(FOOTSIE_PUNISH_PX + 1), 0, ctx({ punishable: true }))).toBe(0);
  });
  it('a ranged hero walks in strictly between the in-band and the zoning hold', () => {
    const r = ctx({ ranged: true });
    expect(footsieStep(box(0), box(FOOTSIE_RANGED_IN_PX), 0, r)).toBe(0);
    expect(footsieStep(box(0), box(FOOTSIE_RANGED_IN_PX + 1), 0, r)).toBe(Cmd.right);
    expect(footsieStep(box(0), box(ARCADE_AI_ZONE_HOLD_PX - 1), 0, r)).toBe(Cmd.right);
    expect(footsieStep(box(0), box(ARCADE_AI_ZONE_HOLD_PX), 0, r)).toBe(0);
  });
  it('the jitter hold needs the foe strictly beyond the jitter distance', () => {
    const c = ctx({ prevCmd: Cmd.right });
    expect(footsieStep(box(0), box(FOOTSIE_JITTER_MIN_PX), Cmd.left, c)).toBe(Cmd.left);
    expect(footsieStep(box(0), box(FOOTSIE_JITTER_MIN_PX + 1), Cmd.left, c)).toBe(Cmd.right);
  });
  it('a dead-on diagonal or an overlapping foe steps along x', () => {
    expect(footsieStep(box(0), box(100, 100), 0, ctx({ punishable: true }))).toBe(Cmd.right | Cmd.primary);
    expect(footsieStep(box(0), box(0), 0, ctx({ punishable: true }))).toBe(Cmd.right | Cmd.primary);
  });
});

describe('kitUse edges', () => {
  const PF = arcadePlayfield();
  const mx = PF.x + PF.w / 2;
  const my = PF.y + PF.h / 2;
  const run = (kind: 'omni' | 'heal' | 'hop' | 'hide', gap: number, o: { hp?: number; tick?: number } = {}): number => {
    const mem: Memory = [...FRESH];
    mem[Mem.hpChangeAt] = 0;
    const v: ObservationView = {
      side: 0, tick: o.tick ?? 100, self: { ...fighter(mx, my), hp: o.hp ?? 1000, maxHp: 1000 }, opponent: fighter(mx + gap, my), cooldowns: [0, 0, 0, 0], matchSeed: 0,
      arcade: { ...FREE, trapIn: 99 },
    };
    return kitUse(['none', kind], mem, v, v.arcade as ArcadeView, Cmd.secondary);
  };
  it('omni, hop and hide are wanted strictly inside their range', () => {
    expect(run('omni', 159) & Cmd.secondary).toBe(Cmd.secondary);
    expect(run('omni', 160) & Cmd.secondary).toBe(0);
    expect(run('hop', 139) & Cmd.secondary).toBe(Cmd.secondary);
    expect(run('hop', 140) & Cmd.secondary).toBe(0);
    expect(run('hide', 199) & Cmd.secondary).toBe(Cmd.secondary);
    expect(run('hide', 200) & Cmd.secondary).toBe(0);
  });
  it('heal is wanted strictly below 55% hp', () => {
    expect(run('heal', 500, { hp: 549 }) & Cmd.secondary).toBe(Cmd.secondary);
    expect(run('heal', 500, { hp: 550 }) & Cmd.secondary).toBe(0);
  });
  it('a fight stale for exactly ARCADE_AI_STALE_TICKS gets the command back untouched', () => {
    expect(run('omni', 500, { tick: ARCADE_AI_STALE_TICKS - 1 }) & Cmd.secondary).toBe(0);
    expect(run('omni', 500, { tick: ARCADE_AI_STALE_TICKS }) & Cmd.secondary).toBe(Cmd.secondary);
  });
});

describe('chimeEscape reach', () => {
  it('escapes when the exit takes exactly the ticks left, guards when it takes one more', () => {
    const h = CHIME_RING2_HALF_PX;
    const trap = { kind: TrapKind.gust, x: 1000, y: 500, own: false, armIn: 0, left: 0 };
    const cx = trap.x + TRAP_BOX_PX / 2;
    const cy = trap.y + TRAP_BOX_PX / 2;
    const self = { x: cx + h + 1 - 30, y: cy - 20, w: 40, h: 40 };
    const pf = { x: -5000, y: self.y, w: 10000, h: self.h };
    expect(chimeEscape(AI_NORMAL, self, [{ ...trap, ringIn: 10 }], pf, true)).toBe(Cmd.right);
    expect(chimeEscape(AI_NORMAL, self, [{ ...trap, ringIn: 9 }], pf, true)).toBe(Cmd.guard);
  });
});

describe('assistObservation canCall', () => {
  it('is false while the cooldown has one tick left, true at zero', () => {
    const setup: MatchSetup = {
      simVersion: 166, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('fiara'), xp: 1, assist: 1 }, { character: characterId('pax'), xp: 1, assist: 2 }],
      p2: [{ character: characterId('pax'), xp: 1 }],
    };
    const w = skipIntro(createMatch(setup));
    step(w, [Cmd.assist, 0]);
    let o = assistObservation(w.state, 0);
    for (let i = 0; i < ASSIST_COOLDOWN_TICKS + 60 && o?.own.readyIn !== 1; i++) {
      step(w, [0, 0]);
      o = assistObservation(w.state, 0);
    }
    expect(o?.own).toMatchObject({ phase: AssistPhase.none, readyIn: 1 });
    expect(o?.canCall).toBe(false);
    step(w, [0, 0]);
    expect(assistObservation(w.state, 0)?.canCall).toBe(true);
  });
});

describe('AgentRng and RandomBot', () => {
  it('a restored side-1 stream continues without rebinding', () => {
    const v = { matchSeed: 9, side: 1 as const };
    const a = new AgentRng();
    for (let i = 0; i < 3; i++) a.int(v, 1000);
    const b = new AgentRng();
    b.load(JSON.parse(JSON.stringify(a.save())) as never);
    for (let i = 0; i < 5; i++) expect(b.int(v, 1000)).toBe(a.int(v, 1000));
  });
  it('RandomBot seed 7 draws a pinned mix of resamples (changes, primary, secondary)', () => {
    const bot = new RandomBot();
    const v: ObservationView = { side: 0, tick: 0, self: fighter(0, 0), opponent: fighter(500, 0), cooldowns: [0, 0, 0, 0], matchSeed: 7 };
    let changes = 0;
    let prev = -1;
    let sec = 0;
    let pri = 0;
    for (let t = 0; t < 4000; t++) {
      const c = bot.observe({ ...v, tick: t });
      if (c !== prev) { changes++; if ((c & Cmd.secondary) !== 0) sec++; if ((c & Cmd.primary) !== 0) pri++; }
      prev = c;
    }
    expect([changes, pri, sec]).toEqual(PINNED);
  });
});
const PINNED = [354, 178, 77]; // characterization for seed 7: resample changes, primary, secondary
