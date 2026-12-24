import { describe, expect, it } from 'vitest';
import {
  ARCADE_TEAM_BASE, ArcadeT, Cmd, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SIM_VERSION, characterId, createMatch, createRenderView, step,
  type SimEvent,
} from '@core/index';
import { EventFx, SHAKE_BY_STRENGTH, type FxSink } from './event-fx';
import { STREAKS_BY_STRENGTH } from './hit-feel';

/**
 * The logic behind tests/e2e/headless-fixed-tick-shots.spec.ts "streak fan, camera shake and hit-stop hold" and "light hit": a real
 * Arcade duel at melee range, the sim events fed to EventFx with a recording sink, the view's hit-stop flag read per tick.
 */
const LIGHT = 32; // Cmd bit 5, the secondary button (Cyclonius's Wind Cone, a light hit)
const SUPER = Cmd.super;

interface Run {
  /** Per tick after the press: the view's `frozen`. */
  readonly ticks: { frozen: boolean }[];
  /** First tick (index into `ticks`) on which the foe lost life, or -1. */
  landed: number;
  readonly streaks: { strength: number; tick: number }[];
  readonly shakes: { ms: number; intensity: number; tick: number }[];
}

function run(hero: string, press: number, gap: number): Run {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }], p2: [{ character: characterId('echo'), xp: 1 }],
  });
  const view = createRenderView(world);
  const out: Run = { ticks: [], landed: -1, streaks: [], shakes: [] };
  let now = 0;
  const sink: FxSink = {
    flash: () => undefined, burst: () => undefined, spark: () => undefined, jitter: () => undefined, number: () => undefined,
    superCut: () => undefined,
    shake: (ms, intensity) => { out.shakes.push({ ms, intensity, tick: now }); },
    streaks: (_a, _t, _c, strength) => { out.streaks.push({ strength, tick: now }); },
  };
  const fx = new EventFx(sink, { reducedMotion: () => false, arcade: true });
  for (let t = 0; t < ROUND_INTRO_TICKS; t++) step(world, [0, 0]);
  world.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = 1000;
  world.state.x[0] = 900 - gap; world.state.y[0] = 360; world.state.dir[0] = 0;
  world.state.x[1] = 900; world.state.y[1] = 360; world.state.dir[1] = 4;
  const hp0 = world.state.hp[1] ?? 0;
  for (let i = 0; i < 90; i++) {
    const events: readonly SimEvent[] = step(world, [i === 0 ? press : 0, 0]);
    now = i;
    fx.consume(events);
    out.ticks.push({ frozen: view.arcade()?.frozen === true });
    if ((world.state.hp[1] ?? 0) < hp0 && out.landed < 0) out.landed = i;
  }
  return out;
}

describe('a super landing at melee range (fixed-tick fan, shake and hit-stop shots)', () => {
  const r = run('fiara', SUPER, 140);
  it('lands on the foe and throws the full super fan with a camera shake', () => {
    expect(r.landed).toBeGreaterThanOrEqual(0);
    expect(r.streaks.length).toBeGreaterThan(0);
    expect(r.streaks.every((s) => s.strength === 3)).toBe(true);
    // The fan is 9 streaks per hit; the e2e read fan.streaks >= 9 off the layer (hit-streak-view.test.ts pins the count).
    expect(STREAKS_BY_STRENGTH[3]).toBeGreaterThanOrEqual(9);
    const shake = r.shakes.find((s) => s.tick >= r.landed);
    expect(shake).toBeDefined();
    expect(shake?.ms).toBe(SHAKE_BY_STRENGTH[3]?.[0]);
    expect(shake?.intensity ?? 0).toBeGreaterThan(0);
  });
  it('holds the game clock (view.frozen) on the landing, then runs again within a second of sim time', () => {
    expect(r.ticks[r.landed]?.frozen).toBe(true);
    const resumed = r.ticks.findIndex((t, i) => i > r.landed && !t.frozen);
    expect(resumed).toBeGreaterThan(r.landed);
    expect(resumed - r.landed).toBeLessThanOrEqual(50);
  });
});

describe('a light hit (fixed-tick light-hit shot)', () => {
  const light = run('cyclonius', LIGHT, 60);
  const sup = run('fiara', SUPER, 140);
  it('lands, throws a streak fan and freezes the clock', () => {
    expect(light.landed).toBeGreaterThanOrEqual(0);
    expect(light.streaks.length).toBeGreaterThan(0);
    expect(light.streaks.every((s) => s.strength < 3)).toBe(true);
    expect(light.ticks[light.landed]?.frozen).toBe(true);
  });
  it('shakes the camera far less than a super (the e2e measured no running shake on its landing tick)', () => {
    const shake = light.shakes.find((s) => s.tick >= light.landed);
    const big = sup.shakes.find((s) => s.tick >= sup.landed);
    expect(big).toBeDefined();
    expect(shake).toBeDefined();
    expect(shake?.intensity ?? Infinity).toBeLessThan((big?.intensity ?? 0) / 2);
    expect(shake?.ms ?? Infinity).toBeLessThan(big?.ms ?? 0);
  });
});
