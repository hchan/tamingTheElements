// SIM_VERSION 191: an Arcade shot's box lies along the way it flies (it used to stay as for east and west).
import { describe, expect, it } from 'vitest';
import { GEM_BUFF_TICKS, GemWater } from '../../../data/gems';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { shotLands, slotDef } from '../../../agents/scripted-ai/arcade-sharper';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_WORLD_BASE, ArcadeW, EntityFlag, EntityKind, GEM_TEAM_BASE, GemT, MAX_ENTITIES } from '../../state';
import { step } from '../../step';
import { createRenderView, type RenderProjectile } from '../../view';
import type { SimWorld } from '../../world';
import { ABILITY_DEFS, spawnBulletId } from '../projectile';
import { skipIntro } from './round-testkit';

const NORTH_EAST = 1;
const NORTH = 2;
const WEST = 4;
const SOUTH = 6;

/** Fighter 0 (`p1`) at (500, 300), the foe far down the stage; no patches. */
function world(p1 = 'hyalia', arcade = true): SimWorld {
  const setup: MatchSetup = {
    simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(p1), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = arcade ? skipIntro(createMatch(setup, true)) : createMatch(setup, true);
  const s = w.state;
  if (arcade) {
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 2;
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  }
  s.x[0] = 500; s.y[0] = 300; s.x[1] = 1000; s.y[1] = 500;
  s.hp[1] = 10_000; s.maxHp[1] = 10_000;
  return w;
}

function shoot(w: SimWorld, ability: string, dir: number): number {
  const idx = ABILITY_DEFS.findIndex((d) => d.id === ability);
  const def = ABILITY_DEFS[idx];
  if (def === undefined) throw new Error(ability);
  return spawnBulletId(w, 0, idx, def, dir);
}

const box = (w: SimWorld, id: number): [number, number] => [w.state.w[id] ?? 0, w.state.h[id] ?? 0];
const centre = (w: SimWorld, id: number): [number, number] =>
  [(w.state.x[id] ?? 0) + (w.state.w[id] ?? 0) / 2, (w.state.y[id] ?? 0) + (w.state.h[id] ?? 0) / 2];
const live = (w: SimWorld, id: number): boolean =>
  w.state.kind[id] === EntityKind.projectile && ((w.state.flags[id] ?? 0) & EntityFlag.alive) !== 0;
const views = (w: SimWorld): RenderProjectile[] => {
  const out: RenderProjectile[] = [];
  createRenderView(w).forEachProjectile((p) => out.push({ ...p }));
  return out;
};

describe('an Arcade shot box lies along its flight', () => {
  it.each([[0, 110, 10], [WEST, 110, 10], [NORTH, 10, 110], [SOUTH, 10, 110], [NORTH_EAST, 60, 60], [5, 60, 60]])(
    'Stinging Filament along dir %i is %i x %i about the same centre', (dir, bw, bh) => {
      const w = world();
      const id = shoot(w, 'stinging-filament', dir);
      expect(box(w, id)).toEqual([bw, bh]);
      expect(centre(w, id)).toEqual([500 + (w.state.w[0] ?? 0) / 2, 300 + (w.state.h[0] ?? 0) / 2]);
    },
  );

  it('the Tornado, whose picture never turns, keeps its box', () => {
    const w = world('eternal-void');
    for (const dir of [0, NORTH, NORTH_EAST]) expect(box(w, shoot(w, 'tornado', dir))).toEqual([20, 60]);
  });

  it('Classic keeps the box it had', () => {
    const w = world('curomo', false);
    expect(box(w, shoot(w, 'stinging-filament', NORTH))).toEqual([110, 10]);
  });

  it('a shot turned upright at the top wall survives its first step', () => {
    const w = world('curomo'); // a body shorter than the 110 px shot
    expect(w.state.h[0]).toBeLessThan(110);
    w.state.y[0] = w.arena.y;
    const id = shoot(w, 'stinging-filament', SOUTH);
    expect(w.state.y[id]).toBe(w.arena.y);
    step(w, [0, 0]);
    expect(live(w, id)).toBe(true);
  });

  it('a Filament fired up no longer hits a foe standing 80 px to the side', () => {
    const w = world();
    const s = w.state;
    s.x[1] = 580; s.y[1] = 100;
    const id = shoot(w, 'stinging-filament', NORTH);
    for (let t = 0; t < 40; t++) step(w, [0, 0]);
    expect(live(w, id)).toBe(false);
    expect(s.hp[1]).toBe(10_000);
  });

  it('a Fireball fired up grows as the mirror of one fired east, a diagonal one stays square', () => {
    const w = world('brazgor');
    const east = shoot(w, 'fireball', 0);
    const up = shoot(w, 'fireball', NORTH);
    const diagonal = shoot(w, 'fireball', NORTH_EAST);
    for (let t = 0; t < 12; t++) step(w, [0, 0]);
    expect(box(w, east)[1]).toBeGreaterThan(12);
    expect(box(w, up)).toEqual([box(w, east)[1], box(w, east)[0]]);
    expect(box(w, diagonal)[0]).toBeGreaterThan(18.5);
    expect(box(w, diagonal)[0]).toBe(box(w, diagonal)[1]);
  });

  it('shards of an upright shot lie along their own flight', () => {
    const w = world('curomo');
    const s = w.state;
    s.gems[GEM_TEAM_BASE + GemT.active] = GemWater.shards + 1;
    s.gems[GEM_TEAM_BASE + GemT.until] = now(s) + GEM_BUFF_TICKS;
    const parent = shoot(w, 'stinging-filament', NORTH);
    s.y[parent] = w.arena.y; // leaves over the top: the shards fly back down and to both diagonals
    step(w, [0, 0]);
    const shards: [number, number, number][] = [];
    for (let i = 0; i < MAX_ENTITIES; i++) if (live(w, i)) shards.push([s.dir[i] ?? 0, s.w[i] ?? 0, s.h[i] ?? 0]);
    expect(shards.length).toBeGreaterThan(1);
    for (const [dir, sw, sh] of shards) {
      if (dir === SOUTH) expect(sh).toBeGreaterThan(sw * 5);
      else expect(sw).toBe(sh);
    }
  });

  it('the view gives the picture its east-west size and the Fire Blast growth', () => {
    const w = world('brazgor');
    shoot(w, 'fire-blast', NORTH);
    for (let t = 0; t < 5; t++) step(w, [0, 0]);
    const [p] = views(w);
    if (p === undefined) throw new Error('no shot');
    expect(p.h).toBeGreaterThan(p.w * 2);
    expect(p.growPx).toBeGreaterThan(0);
    expect(p.growPx).toBe(p.w - 15);
    expect([p.drawW, p.drawH]).toEqual([p.h, p.w]);
  });

  it('the view gives a diagonal shot its east-west shape', () => {
    const w = world();
    shoot(w, 'stinging-filament', NORTH_EAST);
    const [p] = views(w);
    expect([p?.w, p?.h, p?.drawW, p?.drawH]).toEqual([60, 60, 110, 10]);
  });

  it('the computer judges its reach with the turned box', () => {
    const def = slotDef('hyalia', 0);
    if (def === undefined) throw new Error('no def');
    const self = { x: 500, y: 500, w: 80, h: 80 };
    expect(shotLands(def, self, { x: 580, y: 100, w: 80, h: 80 }, NORTH)).toBe(false);
    expect(shotLands(def, self, { x: 500, y: 100, w: 80, h: 80 }, NORTH)).toBe(true);
    expect(shotLands(def, self, { x: 900, y: 500, w: 80, h: 80 }, 0)).toBe(true);
  });

  it('a real cast up at the foe spawns a narrow box', () => {
    const w = world();
    w.state.x[1] = 500; w.state.y[1] = 50;
    for (let t = 0; t < 30 && views(w).length === 0; t++) step(w, [Cmd.primary, 0]);
    const [p] = views(w);
    expect([p?.w, p?.h]).toEqual([10, 110]);
  });
});
