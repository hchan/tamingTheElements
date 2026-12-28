import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { readoutTop } from '../hud/bar-groups';
import { publishStunLine, type EdgeBox } from '../hud/stun-call-spot';
import { twoPlayerStunY } from '../hud/swap-notice';
import { HYPER_BANNER_MS, hyperBannerFrame, hyperBannerText } from './hyper-banner-view';
import { createPhaserFxSink } from './phaser-fx-sink';

function fakeScene(size = { width: 0, height: 0 }) {
  const handlers = new Map<string, Array<(...a: number[]) => void>>();
  const texts: Array<{ text: string; visible: boolean; alpha: number; scale: number; x: number; y: number }> = [];
  const scene = {
    events: {
      on: (e: string, f: () => void) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
      once: (e: string, f: () => void) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
      off: (e: string, f: () => void) => handlers.set(e, (handlers.get(e) ?? []).filter((h) => h !== f)),
    },
    add: {
      text: () => {
        const t = { text: '', visible: true, alpha: 1, scale: 1, x: 0, y: 0 };
        texts.push(t);
        const o: Record<string, unknown> = {
          get text() { return t.text; },
          width: size.width,
          height: size.height,
          setOrigin: () => o,
          setDepth: () => o,
          setText: (s: string) => { t.text = s; return o; },
          setVisible: (v: boolean) => { t.visible = v; return o; },
          setAlpha: (a: number) => { t.alpha = a; return o; },
          setScale: (s: number) => { t.scale = s; return o; },
          setPosition: (x: number, y: number) => { t.x = x; t.y = y; return o; },
        };
        return o;
      },
    },
    scale: { width: 1280, height: 720 },
    cameras: { main: { scrollX: 0, scrollY: 0, width: 1280, height: 720, zoom: 1, shake: () => undefined } },
  };
  return { scene: scene as unknown as Phaser.Scene, handlers, texts };
}

const sinkOf = (scene: Phaser.Scene, paused = false, reduced = false) =>
  createPhaserFxSink(scene, () => undefined, () => undefined, () => paused, () => 0, undefined, () => false, () => undefined, () => reduced);

describe('createPhaserFxSink banner (delayed-hyper S5 counter)', () => {
  it('exposes banner and draws the label low-centre, then clears it after its life', () => {
    const { scene, handlers, texts } = fakeScene();
    const sink = sinkOf(scene);
    expect(typeof sink.banner).toBe('function');
    sink.banner?.('TEAM HYPER');
    expect(texts).toHaveLength(1);
    expect(texts[0]?.text).toBe('TEAM HYPER');
    expect(texts[0]?.visible).toBe(true);
    expect(texts[0]?.x).toBe(640);
    expect(texts[0]?.y).toBeGreaterThan(360);
    expect(hyperBannerText(scene)).toBe('TEAM HYPER');
    handlers.get('update')?.[0]?.(0, HYPER_BANNER_MS + 1);
    expect(hyperBannerText(scene)).toBe('');
    expect(texts[0]?.visible).toBe(false);
    expect(handlers.get('update')?.length).toBe(0);
  });

  it('reuses one text for a second label and holds its age while paused', () => {
    const { scene, handlers, texts } = fakeScene();
    const sink = sinkOf(scene, true);
    sink.banner?.('HYPER x2');
    sink.banner?.('HYPER x3');
    expect(texts).toHaveLength(1);
    expect(handlers.get('update')?.length).toBe(1);
    handlers.get('update')?.[0]?.(0, 10_000);
    expect(hyperBannerText(scene)).toBe('HYPER x3');
  });

  it('holds its age while the super cut-in is up and runs after it clears', () => {
    const { scene, handlers } = fakeScene();
    const reg = new Map<string, unknown>([['tte.cut', true]]);
    (scene as unknown as { registry: unknown }).registry = reg;
    sinkOf(scene).banner?.('HYPER x2');
    handlers.get('update')?.[0]?.(0, 10_000);
    expect(hyperBannerText(scene)).toBe('HYPER x2');
    reg.set('tte.cut', false);
    handlers.get('update')?.[0]?.(0, HYPER_BANNER_MS + 1);
    expect(hyperBannerText(scene)).toBe('');
  });

  it('waits for the round banner lane: hidden and not aging while a round banner is up, then runs', () => {
    const { scene, handlers, texts } = fakeScene();
    const reg = new Map<string, unknown>([['tte.banner', true]]);
    (scene as unknown as { registry: unknown }).registry = reg;
    sinkOf(scene).banner?.('TEAM HYPER');
    handlers.get('update')?.[0]?.(0, 20);
    expect(texts[0]?.visible).toBe(false);
    handlers.get('update')?.[0]?.(0, 1000);
    expect(hyperBannerText(scene)).toBe('');
    reg.set('tte.banner', false);
    handlers.get('update')?.[0]?.(0, 20);
    expect(texts[0]?.visible).toBe(true);
    expect(hyperBannerText(scene)).toBe('TEAM HYPER');
    handlers.get('update')?.[0]?.(0, HYPER_BANNER_MS + 1);
    expect(hyperBannerText(scene)).toBe('');
  });

  it('cancelBanner takes it down at once, and the next call shows again (a rollback took the chain back)', () => {
    const { scene, handlers, texts } = fakeScene();
    const sink = sinkOf(scene);
    sink.banner?.('HYPER x2');
    sink.cancelBanner?.();
    expect(texts[0]?.visible).toBe(false);
    expect(hyperBannerText(scene)).toBe('');
    expect(handlers.get('update')).toEqual([]);
    sink.banner?.('HYPER x2');
    expect(texts[0]?.visible).toBe(true);
  });

  it('reduced motion draws it static: full alpha, no scale pop', () => {
    const { scene, texts } = fakeScene();
    sinkOf(scene, false, true).banner?.('HYPER x2');
    expect(texts[0]?.scale).toBe(1);
    expect(texts[0]?.alpha).toBe(1);
    expect(hyperBannerFrame(HYPER_BANNER_MS - 10, true)).toEqual({ alpha: 1, scale: 1 });
    expect(hyperBannerFrame(0, false).scale).toBeGreaterThan(1);
    expect(hyperBannerFrame(HYPER_BANNER_MS - 10, false).alpha).toBeLessThan(0.1);
  });
});

/** Unscaled call sizes in logical px at 56px: ASSIST measured in the real game, TEAM HYPER (the widest label) estimated. */
const CALLS = { ASSIST: { width: 223, height: 71 }, 'TEAM HYPER': { width: 370, height: 71 } };
/** The longest-seen stun line boxes measured in the real game: 16:9 windows (1280x720, 900x700, Display Size Largest) and 800x1000. */
const STUN_LINES: Record<string, EdgeBox> = {
  wide: { left: 383, right: 898, top: 577, bottom: 617 },
  narrow: { left: 354, right: 926, top: 572, bottom: 617 },
};

describe('the call stands beside the stun line (assist-banner-over-stun-1228)', () => {
  const draw = (label: keyof typeof CALLS, stun: EdgeBox | undefined, reduced: boolean) => {
    const size = CALLS[label];
    const { scene, texts } = fakeScene(size);
    publishStunLine(scene, stun);
    sinkOf(scene, false, reduced).banner?.(label);
    const t = texts[0] ?? { x: NaN, y: NaN, scale: NaN };
    const w = size.width * t.scale;
    const h = size.height * t.scale;
    return { x: t.x, y: t.y, left: t.x - w / 2, right: t.x + w / 2, top: t.y - h / 2, bottom: t.y + h / 2, scale: t.scale };
  };
  const overlap = (a: EdgeBox, b: EdgeBox): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  // Reduced motion draws the settled size at once; without it the first frame is the 1.5x pop, the widest the call gets.
  for (const [name, stun] of Object.entries(STUN_LINES)) {
    for (const label of ['ASSIST', 'TEAM HYPER'] as const) {
      for (const reduced of [true, false]) {
        it(`${label} clears the ${name} stun line and stays on screen, ${reduced ? 'settled' : 'popping'}`, () => {
          const box = draw(label, stun, reduced);
          expect(overlap(box, stun)).toBe(false);
          expect(box.right).toBeLessThanOrEqual(1280);
          expect(box.y).toBeCloseTo(720 * 0.8);
        });
      }
    }
  }

  it('keeps its full size when the room is enough, and caps only the pop when it is not', () => {
    expect(draw('ASSIST', STUN_LINES['wide'], false).scale).toBe(1.5);
    expect(draw('ASSIST', STUN_LINES['narrow'], true).scale).toBe(1);
    const popping = draw('ASSIST', STUN_LINES['narrow'], false);
    expect(popping.scale).toBeGreaterThan(1);
    expect(popping.right).toBeCloseTo(1280 - 16);
  });

  it('moves aside when the line arrives, stays there when the line goes, and the next call starts centred', () => {
    const size = CALLS['ASSIST'];
    const { scene, handlers, texts } = fakeScene(size);
    const sink = sinkOf(scene, false, true);
    const frame = (): number | undefined => {
      handlers.get('update')?.[0]?.(0, 20);
      return texts[0]?.x;
    };
    sink.banner?.('ASSIST');
    expect(texts[0]?.x).toBe(640);
    publishStunLine(scene, STUN_LINES['wide']);
    const moved = frame();
    expect(moved).toBeCloseTo(898 + 16 + size.width / 2);
    publishStunLine(scene, undefined);
    expect(frame()).toBeCloseTo(moved ?? NaN);
    sink.banner?.('ASSIST');
    expect(texts[0]?.x).toBe(640);
  });

  it('stays centred with no stun line, and under the local two-player rows', () => {
    expect(draw('ASSIST', undefined, true).x).toBe(640);
    const bottom = twoPlayerStunY(readoutTop(1));
    expect(draw('ASSIST', { left: 383, right: 898, top: bottom - 40, bottom }, true).x).toBe(640);
  });
});
