import type Phaser from 'phaser';
import { EntityFlag, type RenderCharacter, type RenderProjectile, type RenderView, type SimEvent } from '@core/index';
import { FixedStepDriver } from '../loop/fixed-step-driver';
import { CharacterView } from './character-view';
import { PoseLayer } from './pose-layer';
import { createFrameResolver } from '../assets/sheet-frames';
import { ACTIONS, DIRS, FRAME, framesIn, layoutAtlas, rowKey, type Action, type Dir, type SheetsManifest } from '../assets/sheet-spec';

/** A chainable stand-in for the Phaser Image calls the views and the pose layer make. */
export class FakeImage {
  x = 0;
  y = 0;
  scaleX = 1;
  scaleY = 1;
  rotation = 0;
  angle = 0;
  alpha = 1;
  depth = 0;
  flipX = false;
  visible = true;
  frame = { name: 'right0' };
  texture = { key: '__DEFAULT' };
  get displayWidth(): number { return this.scaleX * 80; }
  get displayHeight(): number { return this.scaleY * 80; }
  setPosition(x: number, y: number): this { this.x = x; this.y = y; return this; }
  setDisplaySize(w: number, h: number): this { this.scaleX = w / 80; this.scaleY = h / 80; return this; }
  setScale(x: number, y: number): this { this.scaleX = x; this.scaleY = y; return this; }
  setRotation(r: number): this { this.rotation = r; this.angle = (r * 180) / Math.PI; return this; }
  setAngle(a: number): this { this.angle = a; this.rotation = (a * Math.PI) / 180; return this; }
  setAlpha(a: number): this { this.alpha = a; return this; }
  setFlipX(f: boolean): this { this.flipX = f; return this; }
  setFrame(name: string): this { this.frame = { name }; return this; }
  setTexture(key: string, frame?: string): this { this.texture = { key }; if (frame !== undefined) this.frame = { name: frame }; return this; }
  setVisible(v: boolean): this { this.visible = v; return this; }
  setDepth(d: number): this { this.depth = d; return this; }
  setOrigin(): this { return this; }
  setTint(): this { return this; }
  setTintMode(): this { return this; }
  clearTint(): this { return this; }
  setBlendMode(): this { return this; }
  destroyed = false;
  destroy(): void { this.destroyed = true; }
  /** The Phaser 4 filter surface HeroShade drives (only used when the rig reports a WebGL renderer). */
  enableFilters(): this { return this; }
  readonly colorMatrix = { reset: () => undefined, brightness: () => undefined };
  readonly shadeFilter = { active: false, colorMatrix: this.colorMatrix };
  readonly filters = { internal: { addColorMatrix: () => this.shadeFilter } };
}

export interface Rig {
  readonly images: FakeImage[];
  readonly scene: Phaser.Scene;
  readonly shake: { isRunning: boolean; progress: number; intensity: { x: number; y: number; set(x: number, y: number): void } };
  /** Textures not loaded yet (every other key exists), the images the loader was asked for, and its pending completions. */
  readonly missing: Set<string>;
  readonly loads: string[];
  readonly done: Map<string, () => void>;
}
export function rig(webgl = false): Rig {
  const missing = new Set<string>();
  const loads: string[] = [];
  const done = new Map<string, () => void>();
  const images: FakeImage[] = [];
  const shake = {
    isRunning: false,
    progress: 0,
    intensity: { x: 0, y: 0, set(x: number, y: number) { this.x = x; this.y = y; } },
  };
  const scene = {
    add: { image: () => { const i = new FakeImage(); images.push(i); return i; } },
    textures: { exists: (k: string) => !missing.has(k), get: () => ({ has: () => false, add: () => undefined, get: () => ({ customData: {} }) }) },
    load: {
      image: (key: string, url: string) => { loads.push(`${key} ${url}`); },
      once: (event: string, fn: () => void) => { done.set(event, fn); },
      start: () => undefined,
    },
    cameras: { main: { shakeEffect: shake } },
    sys: { game: { renderer: { type: webgl ? 2 : 1 } } },
  } as unknown as Phaser.Scene;
  return { images, scene, shake, missing, loads, done };
}

export const SPEED = 5;
export const char = (over: Partial<RenderCharacter> = {}): RenderCharacter => ({
  id: 1, team: 0, sprite: 'circusOfSlime', dir: 0, flags: 0, x: 100, y: 200, px: 100, py: 200, w: 80, h: 80, hp: 1, maxHp: 1,
  restCap: 1, element: 'fire', ...over,
});

export interface Harness {
  readonly layer: PoseLayer;
  readonly cv: CharacterView;
  readonly img: FakeImage;
  readonly c: RenderCharacter;
  readonly sim: { tick: number; frozen: boolean; aim: number; vx: number; vy: number; stunned: boolean };
  readonly projs: RenderProjectile[];
  /** Melee boxes, visited only by forEachProjectile(visit, true). */
  readonly melees: RenderProjectile[];
  readonly shake: Rig['shake'];
  readonly images: FakeImage[];
  readonly loader: Pick<Rig, 'missing' | 'loads' | 'done'>;
  /** Renders one frame `ms` after the previous one; returns the interpolated x the base view drew. */
  step(ms: number): number;
  /** Runs the sim to `now` with the driver, then renders. */
  readonly driver: FixedStepDriver;
  readonly now: number;
  readonly projView: Map<number, { image: FakeImage; glow: FakeImage }>;
  consume(events: SimEvent[]): void;
}

export function harness(
  opts: {
    arcade?: boolean; reduced?: boolean; vx?: number; vy?: number; sheets?: SheetsManifest; missing?: string[]; sprite?: string; foeX?: number; outX?: number; heroX?: number; webgl?: boolean;
  } = {},
): Harness {
  const { scene, images, shake, missing, loads, done } = rig(opts.webgl === true);
  for (const k of opts.missing ?? []) missing.add(k);
  const c = char({ ...(opts.sprite === undefined ? {} : { sprite: opts.sprite }), ...(opts.heroX === undefined ? {} : { x: opts.heroX, px: opts.heroX }) });
  const foe = opts.foeX === undefined ? undefined : char({ id: 2, team: 1, x: opts.foeX, px: opts.foeX });
  // qa-r125: the outgoing hero (id 0, on the field) and the incoming hero (id 1) starting benched, as in a real tag-in.
  const out = opts.outX === undefined ? undefined : char({ id: 0, x: opts.outX, px: opts.outX });
  if (out) c.flags = EntityFlag.benched;
  const projs: RenderProjectile[] = [];
  const melees: RenderProjectile[] = [];
  const projView = new Map<number, { image: FakeImage; glow: FakeImage }>();
  const clock = { t: 0 };
  const sim = { tick: 0, frozen: false, aim: 0, vx: opts.vx ?? SPEED, vy: opts.vy ?? 0, stunned: false };
  const view = {
    get tick() { return sim.tick; },
    arcade: () => (opts.arcade === true ? {
      frozen: sim.frozen, aim: () => sim.aim, guarding: () => false, stunned: () => sim.stunned, rooted: () => false,
      active: (team: number) => (foe !== undefined && team === 1 ? 2 : -1),
    } : undefined),
    forEachCharacter: (visit: (c: RenderCharacter) => void) => { visit(c); if (foe) visit(foe); if (out) visit(out); },
    forEachProjectile: (visit: (p: RenderProjectile) => void, melee?: boolean) => { (melee === true ? melees : projs).forEach(visit); },
  } as unknown as RenderView;
  const cv = new CharacterView(scene);
  const foeView = foe ? new CharacterView(scene) : undefined;
  const outView = out ? new CharacterView(scene) : undefined;
  const img = cv.image as unknown as FakeImage;
  const layer = new PoseLayer({
    scene,
    view,
    characters: { peek: (id) => (id === c.id ? cv : foe && id === foe.id ? foeView : out && id === out.id ? outView : undefined) },
    projectiles: {
      peek: (id) => {
        let v = projView.get(id);
        if (!v) { v = { image: new FakeImage(), glow: new FakeImage() }; projView.set(id, v); }
        return v as unknown as ReturnType<PoseLayerDepsPeek>;
      },
    },
    reduced: () => opts.reduced === true,
    ...(opts.sheets && { sheets: createFrameResolver(opts.sheets), sheetBase: '/base/' }),
  });
  const driver = new FixedStepDriver({
    tick: () => {
      sim.tick++;
      c.px = c.x;
      c.py = c.y;
      c.x += sim.vx;
      c.y += sim.vy;
    },
    now: () => clock.t,
  });
  const h: Harness = {
    layer, cv, img, c, sim, projs, melees, projView, shake, images, driver, loader: { missing, loads, done },
    get now() { return clock.t; },
    step(ms) {
      const before = clock.t;
      clock.t += ms;
      const alpha = driver.frame(clock.t);
      const n = images.length;
      cv.apply(c, sim.tick, alpha, true);
      images.splice(n); // the view's own decor (the dark aura) is not a pose-layer ghost
      const baseX = img.x;
      layer.frame(clock.t, clock.t - before);
      return baseX;
    },
    consume: (events) => { layer.consume(events); },
  };
  return h;
}
export type PoseLayerDepsPeek = ConstructorParameters<typeof PoseLayer>[0]['projectiles']['peek'];

export const feetX = (img: FakeImage): number => {
  // The feet-centre pivot the layer rotates and scales about, reconstructed from the Image's final transform.
  const dw = img.displayWidth;
  const dh = img.displayHeight;
  return img.x + (dw / 2) * Math.cos(img.rotation) - dh * Math.sin(img.rotation);
};

/** A one-atlas manifest for the harness character with `rows` (packed as the packer would). */
export function sheetsWith(rows: readonly [Action, Dir][], sprite = 'circusOfSlime'): SheetsManifest {
  const spec = rows.map(([a, d]) => ({ key: rowKey(a, d), frames: framesIn(a) }));
  const { placements } = layoutAtlas(spec);
  return {
    spec: { frame: FRAME, maxSize: 2048, dirs: [...DIRS], actions: ACTIONS.map(([action, frames]) => ({ action, frames })) },
    sheets: [{
      sprite, url: `img/sheets/${sprite}.png`,
      rows: spec.map((r, k) => ({ key: r.key, frames: Array.from({ length: r.frames }, (_, i) => [(placements[k]?.x ?? 0) + i * FRAME, placements[k]?.y ?? 0] as const) })),
    }],
  };
}
