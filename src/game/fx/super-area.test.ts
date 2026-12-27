import { describe, expect, it } from 'vitest';
import {
  ARCADE_TEAM_BASE, ArcadeT, Cmd, DEFAULT_SIM_FLAGS, EntityFlag, EntityKind, METER_MAX, RACE_SUPERS, ROUND_INTRO_TICKS, SIM_VERSION,
  SimEventKind, arcadePlayfield, characterId, createMatch, createRenderView, step, type SimEvent, type SimWorld,
} from '@core/index';
import { mountDefenceView } from './defence-view';
import { fakeScene, type Fake } from './defence-view-rig';
import { TIDE_FOLLOW_TICKS, TIDE_SPEED_PX, createSuperAreas, type SuperArea } from './super-area';

/**
 * A live super's damage area is an `effect` entity, which `RenderView` does not expose, so the fight scene draws it from the
 * events (fx/super-area.ts). These tests drive the real sim and compare the two every tick.
 */

interface Cast {
  readonly world: SimWorld;
  readonly view: ReturnType<typeof createRenderView>;
  readonly next: (first?: boolean) => readonly SimEvent[];
}

/** An Arcade duel past the intro with full meter, `hero` at (`x`, `y`) facing `dir`, the foe at (`foeX`, `foeY`). */
function cast(hero: string, dir: number, x: number, y: number, foeX: number, foeY: number): Cast {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }], p2: [{ character: characterId('echo'), xp: 1 }],
  });
  const view = createRenderView(world);
  for (let t = 0; t < ROUND_INTRO_TICKS; t++) step(world, [0, 0]);
  const s = world.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = METER_MAX;
  s.x[0] = x; s.y[0] = y; s.dir[0] = dir;
  s.x[1] = foeX; s.y[1] = foeY;
  return { world, view, next: (first = false) => step(world, [first ? Cmd.super : 0, 0]) };
}

/** The live super box the sim would hit with: the effect entity once the game clock has reached its first tick. */
function simBox(world: SimWorld, gameTick: number): { x: number; y: number; w: number; h: number } | undefined {
  const s = world.state;
  for (let i = 0; i < s.kind.length; i++) {
    if (s.kind[i] !== EntityKind.effect || ((s.flags[i] ?? 0) & EntityFlag.alive) === 0) continue;
    if (gameTick <= (s.spawnTick[i] ?? 0)) return undefined;
    return { x: s.x[i] ?? 0, y: s.y[i] ?? 0, w: s.w[i] ?? 0, h: s.h[i] ?? 0 };
  }
  return undefined;
}

const boxOf = (a: SuperArea): { x: number; y: number; w: number; h: number } => ({ x: a.x, y: a.y, w: a.w, h: a.h });

/** Runs one super to its end and returns how many ticks showed a box, failing on the first tick the two differ. */
function compare(c: Cast, hero: string): number {
  const areas = createSuperAreas(c.view);
  let shown = 0;
  let started = false;
  for (let i = 0; i < 260; i++) {
    const events = c.next(i === 0);
    started ||= events.some((e) => e.kind === SimEventKind.superStarted);
    areas.consume(events);
    const sim = simBox(c.world, c.view.gameClock?.tick ?? 0);
    // A spent tide (`after`) is drawn but has no hit area: the block below covers it.
    const mine = areas.areas().filter((a) => a.after === undefined).map(boxOf);
    expect(mine, `tick ${String(i)}`).toEqual(sim ? [sim] : []);
    if (sim) {
      shown++;
      // The view picks what to paint by shape.
      expect(areas.areas()[0]?.shape).toBe(RACE_SUPERS[hero]?.shape);
    }
  }
  expect(started).toBe(true);
  return shown;
}

/** The foe stands in a corner out of reach, so no hit ends a wave early and nothing moves the caster. */
const FAR_Y = arcadePlayfield().y;

describe('the live super area matches the sim box it damages with', () => {
  for (const hero of Object.keys(RACE_SUPERS)) {
    it(`${hero} (${RACE_SUPERS[hero]?.name ?? ''}) facing right and left`, () => {
      expect(compare(cast(hero, 0, 700, 360, 1850, FAR_Y), hero)).toBeGreaterThan(5);
      expect(compare(cast(hero, 4, 1100, 360, 0, FAR_Y), hero)).toBeGreaterThan(5);
    });
  }
  it('faces up and down too (beam and tide)', () => {
    for (const hero of ['fiara', 'curomo']) {
      expect(compare(cast(hero, 2, 700, 460, 1850, FAR_Y), hero)).toBeGreaterThan(5);
      expect(compare(cast(hero, 6, 700, 260, 1850, FAR_Y), hero)).toBeGreaterThan(5);
    }
  });
});

describe('a tidal wave that lands is still seen travelling', () => {
  /** The wave as the view holds it on each view tick from the cast, with whether the sim still has its box. */
  function watch(dir: number, x: number, y: number, foeX: number, foeY: number): { a: SuperArea; sim: boolean; clock: number }[] {
    const c = cast('curomo', dir, x, y, foeX, foeY);
    const areas = createSuperAreas(c.view);
    const seen: { a: SuperArea; sim: boolean; clock: number }[] = [];
    for (let i = 0; i < 200; i++) {
      areas.consume(c.next(i === 0));
      const clock = c.view.gameClock?.tick ?? 0;
      const [a] = areas.areas();
      if (a) seen.push({ a: { ...a }, sim: simBox(c.world, clock) !== undefined, clock });
    }
    return seen;
  }

  it.each([
    ['right', 0, 700, 360, 1000, 360, 1, 0],
    ['left', 4, 1180, 360, 850, 360, -1, 0],
    ['up', 2, 860, 500, 860, 230, 0, -1],
    ['down', 6, 860, 230, 860, 500, 0, 1],
  ])('cast %s: rolls on past its hit, the same way, then goes', (_name, dir, x, y, foeX, foeY, dx, dy) => {
    const seen = watch(dir, x, y, foeX, foeY);
    const live = seen.filter((s) => s.a.after === undefined);
    const spent = seen.filter((s) => s.a.after !== undefined);
    expect(live.every((s) => s.sim)).toBe(true);
    // The sim has dropped the wave a few ticks after it set off.
    expect(new Set(live.map((s) => s.clock)).size).toBeLessThan(TIDE_FOLLOW_TICKS / 2);
    expect(spent.every((s) => !s.sim && s.a.struck)).toBe(true);
    expect(new Set(spent.map((s) => s.a.after)).size).toBe(TIDE_FOLLOW_TICKS + 1);
    const first = spent[0]?.a as SuperArea;
    const last = spent[spent.length - 1]?.a as SuperArea;
    expect([last.x - first.x, last.y - first.y]).toEqual([dx * TIDE_SPEED_PX * TIDE_FOLLOW_TICKS, dy * TIDE_SPEED_PX * TIDE_FOLLOW_TICKS]);
    expect(seen[0]?.a.struck).toBe(false);
  });
});

describe('the fight scene draws it', () => {
  /** The Graphics calls made on the last frame by every object the defence view owns, while `hero`'s super is live. */
  function drawCalls(reduceMotion: boolean): { quiet: number; live: number; after: number } {
    const c = cast('fiara', 0, 700, 360, 1850, FAR_Y);
    const s = fakeScene();
    const consume = mountDefenceView(s.scene, c.view, () => undefined, () => ({ reduceMotion, highContrast: false }), { peek: () => undefined });
    const fills = (): number => s.made.flatMap((o: Fake) => (o.kind === 'graphics' ? o.calls : [])).filter((k) => k.startsWith('fill')).length;
    const frame = (): number => { s.events.emit('postupdate', 0, 16); return fills(); };
    consume(step(c.world, [0, 0]));
    const quiet = frame();
    const out = { quiet, live: 0, after: -1 };
    for (let i = 0; i < 200; i++) {
      consume(c.next(i === 0));
      const n = frame();
      if (simBox(c.world, c.view.gameClock?.tick ?? 0)) out.live = Math.max(out.live, n);
      else if (out.live > 0) { out.after = n; break; }
    }
    return out;
  }

  it('fills the band while the super is live and clears it after', () => {
    for (const reduceMotion of [false, true]) {
      const r = drawCalls(reduceMotion);
      expect(r.quiet).toBe(0);
      expect(r.live).toBeGreaterThan(0);
      expect(r.after).toBe(0);
    }
  });
});
