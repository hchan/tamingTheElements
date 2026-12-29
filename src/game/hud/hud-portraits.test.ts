import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Math: { Vector2: class { constructor(public x: number, public y: number) {} } } } }));

import type { HudCharacter } from './bars';
import { newHudFlags } from './hud-ctx';
import { HUD_TEXT } from './hud-depths';
import { HudPortraits, READY_PULSE_ALPHA, RING_ALPHA, RING_MUTE_LIGHT, RING_MUTE_SAT } from './hud-portraits';

describe('ring tint consts', () => {
  it('pins the ring mute and alpha values', () => {
    expect([RING_MUTE_SAT, RING_MUTE_LIGHT, RING_ALPHA]).toEqual([0.55, 0.72, 0.9]);
    expect(READY_PULSE_ALPHA).toBe(0.95);
  });
});

interface FakeImage { visible: boolean; alpha: number; destroyed: boolean; depth?: number }

function fakeScene(): { scene: never; images: FakeImage[]; texts: FakeImage[]; clock: { now: number } } {
  const clock = { now: 0 };
  const images: FakeImage[] = [];
  const texts: FakeImage[] = [];
  const add = {
    image: (): FakeImage => {
      const im: FakeImage = { visible: true, alpha: 1, destroyed: false };
      const self = im as unknown as Record<string, unknown>;
      self['setOrigin'] = (): unknown => im;
      self['setDepth'] = (d: number): unknown => { im.depth = d; return im; };
      self['setVisible'] = (v: boolean): unknown => { im.visible = v; return im; };
      self['setAlpha'] = (a: number): unknown => { im.alpha = a; return im; };
      self['destroy'] = (): void => { im.destroyed = true; };
      images.push(im);
      return im;
    },
    text: (): FakeImage => {
      const t: FakeImage = { visible: true, alpha: 1, destroyed: false };
      const self = t as unknown as Record<string, unknown>;
      for (const m of ['setOrigin', 'setText', 'setPosition']) self[m] = (): unknown => t;
      self['setDepth'] = (d: number): unknown => { t.depth = d; return t; };
      self['setAlpha'] = (): unknown => t;
      self['setVisible'] = (): unknown => t;
      self['destroy'] = (): void => { t.destroyed = true; };
      texts.push(t);
      return t;
    },
  };
  return { scene: { add, time: clock } as never, images, texts, clock };
}

interface Call { m: string; args: unknown[] }
function fakeGfx(): { gfx: never; calls: Call[] } {
  const calls: Call[] = [];
  const g: Record<string, unknown> = {};
  for (const m of ['fillStyle', 'fillCircle', 'fillPoints', 'fillRect', 'lineStyle', 'strokeRect', 'strokeRoundedRect', 'strokePoints', 'lineBetween']) g[m] = (...args: unknown[]): unknown => { calls.push({ m, args }); return g; };
  return { gfx: g as never, calls };
}

const hero = (over: Partial<HudCharacter> = {}): HudCharacter => ({ id: 0, sprite: 'none', element: 'fire', hp: 5, maxHp: 10, restCap: 10, dead: false, benched: false, ...over });
const bars = { drawBar: vi.fn(), drawTrail: vi.fn() };
const readyView = { actionBar: () => ({ swapReadyTick: 0, tick: 10 }), arcade: () => undefined } as never;

function make(): { p: HudPortraits; images: FakeImage[]; flags: ReturnType<typeof newHudFlags>; clock: { now: number } } {
  const { scene, images, clock } = fakeScene();
  const flags = newHudFlags();
  const p = new HudPortraits(scene, flags, bars as never, () => undefined);
  p.create();
  return { p, images, flags, clock };
}

/** Alpha of the frame stroke (the first lineStyle drawn by drawChip) at a given clock time, on a screen that has drawn `frame` frames. */
function frameAlpha(timeMs: number, reduceMotion: boolean, frame = 0): number {
  const { p, flags, clock } = make();
  clock.now = timeMs;
  flags.frame = frame;
  flags.reduceMotion = reduceMotion;
  const { gfx, calls } = fakeGfx();
  p.drawChip(gfx, readyView, 0, 0, hero());
  const ls = calls.find((c) => c.m === 'lineStyle');
  return ls?.args[2] as number;
}

describe('HudPortraits', () => {
  it('create() pools 10 images: 2 active plus 2 x 4 bench', () => {
    expect(make().images).toHaveLength(10);
  });

  it('portrait images sit at depth 99 and the bench label at HUD_TEXT', () => {
    const { scene, images, texts } = fakeScene();
    const p = new HudPortraits(scene, newHudFlags(), bars as never, () => undefined);
    p.create();
    expect(images.map((im) => im.depth)).toEqual(Array<number>(10).fill(99));
    const row = p.benchMarkers[0];
    if (row) row[0] = [{ kind: 'heal', shape: 'heart', label: '3', alpha: 1, scale: 1, ariaLabel: 'heal' }];
    p.drawChip(fakeGfx().gfx, undefined, 0, 0, hero());
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.every((t) => t.depth === HUD_TEXT)).toBe(true);
  });

  it('hideTeam(1) hides exactly index 1 and 6..9', () => {
    const { p, images } = make();
    for (const im of images) im.visible = true;
    p.hideTeam(1);
    expect(images.map((im, i) => (im.visible ? -1 : i)).filter((i) => i >= 0)).toEqual([1, 6, 7, 8, 9]);
  });

  it("the arcade avatar clears last frame's bench pictures, so a shorter bench leaves none behind (trio-fights-seen-1229)", () => {
    const { p, images } = make();
    for (const im of images) im.visible = true;
    p.drawArcadeAvatar(fakeGfx().gfx, 1, hero());
    // Index 1 is the avatar itself (no texture in this fake); 6..9 are team 1's chips, drawChip puts back those still benched.
    expect(images.map((im, i) => (im.visible ? -1 : i)).filter((i) => i >= 0)).toEqual([1, 6, 7, 8, 9]);
  });

  it('a dead chip is dimmed to 0.35 and draws the red cross', () => {
    const { p, images } = make();
    const { gfx, calls } = fakeGfx();
    p.drawChip(gfx, undefined, 0, 0, hero({ dead: true }));
    expect(images[2]?.alpha).toBe(0.35);
    expect(calls.filter((c) => c.m === 'lineBetween')).toHaveLength(2);
    expect(calls.some((c) => c.m === 'lineStyle' && c.args[1] === 0xff5a4a)).toBe(true);
  });

  it('a living chip stays at alpha 1 with no cross', () => {
    const { p, images } = make();
    const { gfx, calls } = fakeGfx();
    p.drawChip(gfx, undefined, 0, 0, hero());
    expect(images[2]?.alpha).toBe(1);
    expect(calls.some((c) => c.m === 'lineBetween')).toBe(false);
  });

  it('ready pulse is steady at 1 with reduceMotion, and varies without it', () => {
    expect(frameAlpha(0, true)).toBe(1);
    expect(frameAlpha(250, true)).toBe(1);
    expect(frameAlpha(0, false)).not.toBe(frameAlpha(250, false));
  });

  it('the ready pulse beats once a second however many frames the screen draws', () => {
    expect(frameAlpha(250, false, 60)).toBe(frameAlpha(250, false, 15));
    expect(frameAlpha(1250, false, 300)).toBeCloseTo(frameAlpha(250, false, 0), 6);
    expect(frameAlpha(0, false)).toBeCloseTo(1, 6);
    expect(frameAlpha(500, false)).toBeCloseTo(0.6, 6);
  });

  it('under high contrast a ready tag still looks different from a waiting one, even with reduce motion', () => {
    const waitingView = { actionBar: () => ({ swapReadyTick: 20, tick: 10 }), arcade: () => undefined } as never;
    const frame = (view: never, over: Partial<HudCharacter> = {}): unknown[] => {
      const { p, flags } = make();
      flags.highContrast = true;
      flags.reduceMotion = true;
      const { gfx, calls } = fakeGfx();
      p.drawChip(gfx, view, 0, 0, hero(over));
      return calls.find((c) => c.m === 'lineStyle')?.args ?? [];
    };
    expect(frame(readyView)).toEqual([5, 0xffffff, 1]);
    expect(frame(waitingView)).toEqual([3, 0x9a9a9a, READY_PULSE_ALPHA]);
    expect(frame(readyView, { dead: true })[1]).toBe(0x777777);
  });

  it('destroy() destroys every image and empties the pool', () => {
    const { p, images } = make();
    p.destroy();
    expect(images.every((im) => im.destroyed)).toBe(true);
    const { gfx } = fakeGfx();
    p.drawChip(gfx, undefined, 0, 0, hero({ dead: true }));
    expect(images[2]?.alpha).toBe(1);
  });
});
