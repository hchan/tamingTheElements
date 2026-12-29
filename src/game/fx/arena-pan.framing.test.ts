import {
  createMatch, createRenderView, DEFAULT_SIM_FLAGS, EntityFlag, step,
  type CharacterId, type RenderCharacter, type RenderView, type SimWorld,
} from '@core/index';
import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { arcadeBodyScale } from '../views/display-scale';
import { visualBox } from '../views/hero-scale';
import { koPunch, mountArenaPan, panFraming } from './arena-pan';
import { shakeOffset } from './camera-shake';
import { Emitter } from './terrain-view-testkit';

/** The panning camera over real Arcade matches: who is in the picture, and where the camera rests. */
const WORLD = 1920;

function stage(view: RenderView, reduced = false, width = 1280) {
  const parent = { width, height: 720 };
  const resizes: (() => void)[] = [];
  const shake = { isRunning: false, _offsetX: 0, _offsetY: 0 };
  const main = {
    width, zoom: 1, scrollX: 0, cx: 640, shakeEffect: shake,
    setZoom(z: number) { main.zoom = z; return main; },
    centerOn(x: number) { main.cx = x; main.scrollX = x - main.width / 2; return main; },
  };
  const scale = {
    width, height: 720, parentSize: parent,
    on: (_: string, fn: () => void) => { resizes.push(fn); },
    off: () => undefined,
    setGameSize(w: number, h: number) { scale.width = w; scale.height = h; main.width = w; },
  };
  const events = new Emitter();
  const scene = { events, scale, cameras: { main } } as unknown as Phaser.Scene;
  mountArenaPan(scene, view, () => 1, () => reduced);
  const frame = (ms = 1000 / 60): void => { events.emit('update', 0, ms); };
  /** The browser window changes width: the game is re-sized and the scene's own fit re-centres the camera on the 16:9 box. */
  const resize = (w: number): void => {
    parent.width = w;
    for (const fn of resizes) fn();
    main.setZoom(1).centerOn(640);
  };
  return { scene, main, shake, frame, resize, camera: main as unknown as Phaser.Cameras.Scene2D.Camera };
}

/** World px by which the worst shown fighter's drawn body passes a side of the picture (<= 0: all inside). */
function cutOff(view: RenderView, cam: { cx: number; zoom: number; width: number }): number {
  const half = cam.width / cam.zoom / 2;
  let worst = -Infinity;
  view.forEachCharacter((c: RenderCharacter) => {
    if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0) return;
    const b = visualBox(c.x, c.y, c.w, c.h, arcadeBodyScale(c.sprite, c.h), { x: 0, y: 0, w: 0, h: 0 }, WORLD);
    worst = Math.max(worst, cam.cx - half - b.x, b.x + b.w - (cam.cx + half));
  });
  return worst;
}

/** A real match of `size` heroes a side, run into the first round's fight; `put` stands the two active heroes at x. */
function fight(size: number) {
  const team = (['fiara', 'pax', 'lavax'] as CharacterId[]).slice(0, size).map((character) => ({ character, xp: 1 }));
  const world: SimWorld = createMatch({ simVersion: 0, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1, p1: team, p2: team });
  for (let t = 0; t < 100; t++) step(world, [0, 0]);
  const view = createRenderView(world);
  const put = (x1: number, x2: number): void => {
    world.state.x[0] = x1;
    world.state.x[size] = x2;
  };
  return { world, view, put };
}

describe('nobody is left out of the picture', () => {
  it.each([1, 2, 3])('%ivs: heroes at both walls, with Reduce motion on', (size) => {
    const g = fight(size);
    g.put(0, WORLD - 80);
    const s = stage(g.view, true);
    s.frame();
    expect(cutOff(g.view, s.main)).toBeLessThanOrEqual(0);
  });

  it('with Reduce motion, close heroes keep zoom 1, and a cut out holds until they are well together again', () => {
    const g = fight(1);
    g.put(800, 1000);
    const s = stage(g.view, true);
    s.frame();
    expect(s.main.zoom).toBe(1);
    g.put(200, 1600);
    s.frame();
    expect(s.main.zoom).toBeCloseTo(2 / 3, 10);
    g.put(400, 1500);
    s.frame();
    expect(s.main.zoom).toBeCloseTo(2 / 3, 10);
    g.put(600, 1300);
    s.frame();
    expect(s.main.zoom).toBe(1);
  });

  it('a window narrowed while zoomed re-frames at once', () => {
    const g = fight(1);
    g.put(0, WORLD - 80);
    const s = stage(g.view, false, 1920);
    s.frame();
    s.resize(1280);
    s.frame();
    expect(cutOff(g.view, s.main)).toBeLessThanOrEqual(0);
  });
});

/** Player 2's only hero falls: the sim runs its own K.O. */
function knockOut(g: ReturnType<typeof fight>, s: ReturnType<typeof stage>): void {
  g.world.state.hp[1] = 0;
  step(g.world, [0, 0]);
  s.frame();
}

describe('the camera around a K.O. and the next round', () => {
  it('returns to rest after the punch-in even when one long frame ends it', () => {
    const g = fight(1);
    g.put(700, 1100);
    const s = stage(g.view);
    s.frame();
    knockOut(g, s);
    const rest = panFraming(s.scene);
    koPunch(s.scene);
    s.frame(350);
    expect(s.main.zoom).toBeGreaterThan(rest.zoom);
    s.frame(400);
    expect(s.main.zoom).toBe(rest.zoom);
    expect(s.main.cx).toBe(rest.centerX);
  });

  it('the punch-in never pushes the winner out of the picture, however far from the fallen hero', () => {
    const g = fight(1);
    g.put(0, WORLD - 80);
    const s = stage(g.view);
    s.frame();
    const fallen = { x: WORLD - 40, y: 520 };
    knockOut(g, s);
    koPunch(s.scene, fallen);
    s.frame(350);
    expect(s.main.zoom).toBeGreaterThan(panFraming(s.scene).zoom);
    expect(cutOff(g.view, s.main)).toBeLessThanOrEqual(1e-6);
  });

  it('keeps its framing through a window resize while a fighter is down', () => {
    const g = fight(1);
    g.put(1300, 1600);
    const s = stage(g.view);
    s.frame();
    knockOut(g, s);
    const before = panFraming(s.scene).centerX;
    s.resize(1280);
    s.frame();
    expect(s.main.cx).toBe(before);
  });

  it('starts the next round already framed, with no slide from where the last one ended', () => {
    const g = fight(1);
    g.put(560, 1640);
    const s = stage(g.view);
    s.frame();
    knockOut(g, s);
    for (let t = 0; t < 600 && g.view.arcade()?.round === 1; t++) {
      step(g.world, [0, 0]);
      s.frame(20);
    }
    expect(g.view.arcade()?.round).toBe(2);
    expect(panFraming(s.scene)).toEqual({ centerX: WORLD / 2, zoom: 1 });
  });
});

describe('camera shake at a wall', () => {
  it('never shows past the side of the arena, and still shakes inwards', () => {
    const g = fight(1);
    g.put(0, 200);
    const s = stage(g.view);
    s.frame();
    s.shake.isRunning = true;
    s.shake._offsetX = 30;
    expect(shakeOffset(s.camera).x).toBe(0);
    s.shake._offsetX = -30;
    expect(shakeOffset(s.camera).x).toBe(-30);
    g.put(WORLD - 280, WORLD - 80);
    s.frame();
    s.frame(1000);
    expect(shakeOffset(s.camera).x).toBe(0);
    s.shake._offsetX = 30;
    expect(shakeOffset(s.camera).x).toBe(30);
  });
});
