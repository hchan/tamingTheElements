import { afterEach, describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { LINES, LINE_STRIDE, LineKind, MAX_PARTS_TOTAL, PARTS } from './idle-aura';
import {
  HALO_SCALE, IDLE_BACK_DEPTH, IDLE_FRONT_DEPTH, MAX_HALOS, PART_LIFT, drawHalos, drawLines, drawParts, haloAlpha,
  type AuraDrawState,
} from './idle-aura-draw';
import { CELL } from './idle-aura-paint';
import { recordGfx, type GfxCall } from './record-gfx-testkit';

type Fake = { im: Phaser.GameObjects.Image; calls: GfxCall[]; state: { visible: boolean } };

/** A chainable fake Image: records every call and keeps the last visible/frame state. */
function fakeImage(frame = ''): Fake {
  const calls: GfxCall[] = [];
  const state = { visible: true };
  const target: Record<string, unknown> = { frame: { name: frame } };
  const proxy: unknown = new Proxy(target, {
    get: (t, fn: string) => {
      if (fn in t) return t[fn];
      return (...args: unknown[]) => {
        calls.push({ fn, args });
        if (fn === 'setVisible') state.visible = args[0] as boolean;
        if (fn === 'setFrame') (t.frame as { name: string }).name = args[0] as string;
        return proxy;
      };
    },
  });
  return { im: proxy as Phaser.GameObjects.Image, calls, state };
}

function makeState(): { st: AuraDrawState; back: ReturnType<typeof recordGfx>; front: ReturnType<typeof recordGfx>; made: Fake[] } {
  const back = recordGfx();
  const front = recordGfx();
  const made: Fake[] = [];
  const gfxQueue = [back, front];
  const arena = {
    add: {
      graphics: () => {
        const g = gfxQueue.shift() as ReturnType<typeof recordGfx>;
        return { setDepth: () => g.gfx };
      },
      image: (_x: number, _y: number, _k: string, frame: string) => {
        const f = fakeImage(frame);
        made.push(f);
        return f.im;
      },
    },
  } as unknown as Phaser.Scene;
  const st: AuraDrawState = {
    arena, backG: undefined, frontG: undefined, imgs: [], halos: [], shades: [], haloData: new Float32Array(MAX_HALOS * 5),
    haloColor: [], haloAdd: [], nHalo: 0, nPart: 0, nSeg: 0, hidden: false, contrastNow: false,
    total: { parts: 0, front: 0, back: 0, segs: 0 },
  };
  return { st, back, front, made };
}

const callsOf = (calls: GfxCall[], fn: string): GfxCall[] => calls.filter((c) => c.fn === fn);

describe('haloAlpha / HALO_SCALE / PART_LIFT', () => {
  it('scales by element, pulse, amount, dim and halves in high contrast', () => {
    expect(haloAlpha('air', 1, 1, 1, false)).toBeCloseTo(0.7);
    expect(haloAlpha('water', 1, 1, 1, false)).toBeCloseTo(0.7 * 1.7);
    expect(haloAlpha('earth', 1, 1, 1, false)).toBeCloseTo(0.4);
    expect(haloAlpha('fire', 0.5, 0.5, 1, false)).toBeCloseTo(0.7 * 0.93 * 0.25);
    expect(haloAlpha('air', 1, 1, 1, true)).toBeCloseTo(0.35);
    expect(haloAlpha('air', 1, 1, 0, false)).toBe(0);
  });
  it('keeps the exported tables stable', () => {
    expect(Object.keys(HALO_SCALE).sort()).toEqual(['earth', 'fire', 'water']);
    expect(Object.keys(PART_LIFT)).toEqual(expect.arrayContaining(['flame', 'ember', 'drop', 'bubble', 'ripple', 'puddle', 'grit', 'pebble', 'dust']));
    for (const l of Object.values(PART_LIFT)) {
      expect(l.size).toBeGreaterThanOrEqual(1);
      expect(l.alpha).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('drawLines', () => {
  const saved = LINES.slice();
  afterEach(() => { LINES.set(saved); });
  const put = (n: number, kind: number, alpha: number): void => { LINES.set([10, 20, 30, 40, alpha, kind], n * LINE_STRIDE); };

  it('creates both graphics once and clears them each pass', () => {
    const { st, back, front } = makeState();
    drawLines(st);
    drawLines(st);
    expect(callsOf(back.calls, 'clear')).toHaveLength(2);
    expect(callsOf(front.calls, 'clear')).toHaveLength(2);
    expect(st.backG).toBe(back.gfx);
    expect(st.frontG).toBe(front.gfx);
  });
  it('draws a glow and a core stroke per visible segment: arcs in front, cracks behind', () => {
    const { st, back, front } = makeState();
    put(0, LineKind.arc, 0.5);
    put(1, LineKind.crack, 0.5);
    put(2, LineKind.sheen, 0.001); // below the alpha cutoff: skipped
    st.nSeg = 3;
    drawLines(st);
    expect(callsOf(front.calls, 'lineBetween')).toHaveLength(2);
    expect(callsOf(back.calls, 'lineBetween')).toHaveLength(2);
    expect(callsOf(front.calls, 'lineBetween')[0]?.args).toEqual([10, 20, 30, 40]);
    expect(callsOf(front.calls, 'lineStyle').map((c) => c.args[0])).toEqual([9, 3]);
    expect(callsOf(back.calls, 'lineStyle').map((c) => c.args[0])).toEqual([12, 6]);
  });
  it('uses a black 4 px underlay in high contrast', () => {
    const { st, front } = makeState();
    put(0, LineKind.arc, 0.5);
    st.nSeg = 1;
    st.contrastNow = true;
    drawLines(st);
    expect(callsOf(front.calls, 'lineStyle')[0]?.args.slice(0, 2)).toEqual([4, 0x000000]);
  });
});

describe('drawHalos', () => {
  it('builds a halo and a shade per active halo with position, scale and alpha from haloData', () => {
    const { st, made } = makeState();
    st.nHalo = 1;
    st.haloData.set([100, 200, CELL * 2, CELL, 0.5]);
    st.haloColor[0] = 0xabcdef;
    st.haloAdd[0] = true;
    drawHalos(st);
    expect(made).toHaveLength(2);
    expect(st.halos).toHaveLength(1);
    expect(st.shades).toHaveLength(1);
    const halo = made.find((m) => m.calls.some((c) => c.fn === 'setTint' && c.args[0] === 0xabcdef)) as Fake;
    expect(callsOf(halo.calls, 'setPosition')[0]?.args).toEqual([100, 200]);
    expect(callsOf(halo.calls, 'setScale')[0]?.args).toEqual([2, 1]);
    expect(callsOf(halo.calls, 'setAlpha')[0]?.args).toEqual([0.5]);
    expect(halo.state.visible).toBe(true);
  });
  it('hides the shade of a non-additive halo, and every halo when the view is hidden', () => {
    const { st, made } = makeState();
    st.nHalo = 2;
    st.haloData.set([0, 0, CELL, CELL, 1, 0, 0, CELL, CELL, 1]);
    st.haloAdd[0] = false;
    st.haloAdd[1] = true;
    drawHalos(st);
    expect(made).toHaveLength(4);
    const visible = made.filter((m) => m.state.visible).length;
    expect(visible).toBe(3); // two halos plus the one additive shade
    st.hidden = true;
    drawHalos(st);
    expect(made).toHaveLength(4);
    expect(made.every((m) => !m.state.visible)).toBe(true);
  });
});

describe('drawParts', () => {
  const saved = PARTS.map((p) => ({ ...p }));
  afterEach(() => { PARTS.forEach((p, i) => Object.assign(p, saved[i])); });
  const setPart = (i: number, over: Partial<(typeof PARTS)[number]>): void => {
    Object.assign(PARTS[i] as object, { x: 5, y: 6, size: 10, alpha: 0.1, rot: 0.25, frame: 'ember', color: 0x123456, add: false, front: false }, over);
  };

  it('draws visible parts back pass first, with lift-scaled size and alpha', () => {
    const { st, made } = makeState();
    setPart(0, { front: true, frame: 'flame' });
    setPart(1, { front: false, frame: 'ember' });
    setPart(2, { alpha: 0 }); // skipped
    st.nPart = 3;
    drawParts(st);
    expect(st.total).toEqual({ parts: 2, front: 1, back: 1, segs: 0 });
    const ember = made[0] as Fake;
    const lift = PART_LIFT['ember'] as { size: number; alpha: number };
    expect(callsOf(ember.calls, 'setScale')[0]?.args[0]).toBeCloseTo((10 * 3.8 * lift.size) / CELL);
    expect(callsOf(ember.calls, 'setAlpha')[0]?.args[0]).toBeCloseTo(Math.min(1, 0.1 * 5 * lift.alpha));
    expect(callsOf(ember.calls, 'setDepth')[0]?.args).toEqual([IDLE_BACK_DEPTH]);
    const flame = made[1] as Fake;
    expect(callsOf(flame.calls, 'setDepth')[0]?.args).toEqual([IDLE_FRONT_DEPTH]);
    const [sx, sy] = callsOf(flame.calls, 'setScale')[0]?.args as number[];
    expect(sy).toBeCloseTo((sx as number) * 2.2);
  });
  it('hides unused pooled images and caps at MAX_PARTS_TOTAL', () => {
    const { st, made } = makeState();
    setPart(0, {});
    st.nPart = 1;
    drawParts(st);
    const extra = fakeImage('ember');
    st.imgs.push(extra.im);
    drawParts(st);
    expect(extra.state.visible).toBe(false);
    expect(made).toHaveLength(1);
    for (let i = 0; i < MAX_PARTS_TOTAL; i++) setPart(i, {});
    st.nPart = MAX_PARTS_TOTAL;
    drawParts(st);
    expect(st.total.parts).toBe(MAX_PARTS_TOTAL);
  });
  it('hides every image and clears the graphics when hidden', () => {
    const { st, made } = makeState();
    setPart(0, {});
    st.nPart = 1;
    drawParts(st);
    const g = recordGfx();
    st.backG = g.gfx;
    st.hidden = true;
    drawParts(st);
    expect(made[0]?.state.visible).toBe(false);
    expect(callsOf(g.calls, 'clear')).toHaveLength(1);
  });
});
