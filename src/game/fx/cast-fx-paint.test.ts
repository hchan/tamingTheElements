import { describe, expect, it } from 'vitest';
import { paintCastFx, type CastFx } from './cast-fx-paint';
import type { CastFxKind } from './cast-fx-table';

import { recordGfx, type GfxCall } from './record-gfx-testkit';

type Call = GfxCall<number>;
const rec = () => recordGfx<number>();

const BOX = { x: 100, y: 200, w: 120, h: 60 };
const fx = (kind: CastFxKind, box?: typeof BOX): CastFx => ({ kind, x: 300, y: 250, dir: 0, born: 0, box });

function paint(kind: CastFxKind, age: number, opts: { reduced?: boolean; box?: typeof BOX } = {}) {
  const under = rec();
  const glow = rec();
  const keep = paintCastFx(fx(kind, opts.box), age, opts.reduced ?? false, under.gfx, glow.gfx);
  return { keep, under: under.calls, glow: glow.calls };
}
const colors = (calls: Call[]): number[] => calls.filter((c) => c.fn === 'lineStyle' || c.fn === 'fillStyle').map((c) => c.args[c.fn === 'lineStyle' ? 1 : 0] as number);
const count = (calls: Call[], fn: string): number => calls.filter((c) => c.fn === fn).length;

/** kind -> [last live tick, signature colour literal, call that proves the shape]. Literals on purpose: a changed palette must fail. */
const TABLE: [CastFxKind, number, number, string][] = [
  ['bite', 14, 0xd2641c, 'strokePoints'],
  ['spray', 30, 0xc8581a, 'strokeCircle'],
  ['gore', 22, 0xe0782a, 'strokePoints'],
  ['hide', 40, 0xb8480f, 'strokeCircle'],
  ['coil', 20, 0x8a6a2c, 'strokePoints'],
  ['breath', 15, 0xd2581a, 'fillPoints'],
  ['skitter', 24, 0x9aa6a2, 'lineBetween'],
  ['spore', 40, 0x8a8f3c, 'fillCircle'],
  ['mend', 40, 0xe6e0a8, 'strokeEllipse'],
  ['lure', 40, 0x2fa6a0, 'fillCircle'],
];

/** Per-kind draw-call counts at mid-life (SHAPE_COUNT, REDUCED_CALLS) and at the sampled live age (LIVE_CALLS); measured twice, painter code only. */
const SHAPE_COUNT: Record<string, number> = { bite: 8, spray: 3, gore: 3, hide: 3, coil: 9, breath: 24, skitter: 21, spore: 32, mend: 2, lure: 22 };
const REDUCED_CALLS: Record<string, number> = { bite: 44, spray: 54, gore: 44, hide: 46, coil: 50, breath: 114, skitter: 94, spore: 64, mend: 108, lure: 52 };
const LIVE_CALLS: Record<string, number> = { hurl: 56, roll: 16, hurlhit: 102, rollhit: 116, rollpath: 24, bellp: 52, mote: 40, pull: 56, chaos: 20, crimson: 14 };

describe('paintCastFx', () => {
  for (const [kind, ticks, color, shape] of TABLE) {
    describe(kind, () => {
      const box = kind === 'coil' || kind === 'breath' ? BOX : undefined;

      it('draws its signature colour and shape mid-life and stays', () => {
        const r = paint(kind, Math.floor(ticks / 2), { box });
        expect(r.keep).toBe(true);
        expect(colors([...r.under, ...r.glow])).toContain(color);
        expect(count([...r.under, ...r.glow], shape)).toBe(SHAPE_COUNT[kind]);
      });

      it('stays through its last tick, then is spent and draws nothing', () => {
        expect(paint(kind, ticks, { box }).keep).toBe(true);
        const gone = paint(kind, ticks + 1, { box });
        expect(gone.keep).toBe(false);
        expect([...gone.under, ...gone.glow]).toEqual([]);
      });

      it('still draws under reduced motion', () => {
        const r = paint(kind, Math.floor(ticks / 2), { box, reduced: true });
        expect(r.keep).toBe(true);
        expect(r.under.length + r.glow.length).toBe(REDUCED_CALLS[kind]);
      });
    });
  }

  it('bite: dark underlay, coloured body and hot core strokes on the normal layer, a wide halo on the glow layer', () => {
    const r = paint('bite', 7);
    const strokes = r.under.filter((c) => c.fn === 'lineStyle');
    expect(strokes.slice(0, 3).map((c) => [c.args[0], c.args[1]])).toEqual([[9, 0x000000], [5, 0xd2641c], [1.5, 0xffc060]]);
    expect(r.glow.find((c) => c.fn === 'lineStyle')?.args.slice(0, 2)).toEqual([12, 0xd2641c]);
  });

  it('coil and breath are box-bound: without a box they fall back to the cinder spray ring', () => {
    for (const kind of ['coil', 'breath'] as const) {
      const r = paint(kind, 5);
      expect(r.keep).toBe(true);
      expect(colors(r.under)).toContain(0xc8581a);
      expect(count(r.under, 'strokeCircle')).toBe(2);
    }
  });

  it('coil frames the box and winds two bands; breath fans four tongues', () => {
    const coil = paint('coil', 10, { box: BOX });
    expect(coil.under.find((c) => c.fn === 'lineStyle')?.args.slice(0, 2)).toEqual([2, 0x8a6a2c]);
    expect(coil.under.filter((c) => c.fn === 'lineStyle' && c.args[0] === 9 && c.args[1] === 0x8a6a2c)).toHaveLength(2);
    const breath = paint('breath', 8, { box: BOX });
    expect(breath.under.filter((c) => c.fn === 'fillPoints')).toHaveLength(24); // per tongue: 4 soft-fill layers, a dark and a coloured fill
    expect(breath.glow.filter((c) => c.fn === 'strokePoints')).toHaveLength(4);
  });

  it('skitter draws a streak per line on both layers and a puff ring', () => {
    const r = paint('skitter', 10);
    expect(count(r.under, 'lineBetween')).toBe(2 * count(r.glow, 'lineBetween'));
    expect(count(r.under, 'strokeCircle')).toBe(2);
  });

  it('sprite-path spore draws olive body puffs on the normal layer and a halo on the glow layer', () => {
    const r = paint('spore', 20);
    expect(colors(r.under)).toContain(0x8a8f3c);
    expect(count(r.glow, 'fillCircle')).toBe(20);
  });

  it('lure paints a teal bulb with a gold core on the glow layer', () => {
    const r = paint('lure', 20);
    expect(colors(r.under)).toEqual(expect.arrayContaining([0x1d4a4a, 0x145c5a, 0x2fa6a0]));
    expect(colors(r.glow).some((c) => c !== 0x2fa6a0)).toBe(true); // the gold core differs from the teal halo
  });

  it('kinds with their own painter modules (rock, bell, mote, pull, chaos, crimson, path) draw while live and expire', () => {
    const live: [CastFxKind, number][] = [['hurl', 5], ['roll', 5], ['hurlhit', 2], ['rollhit', 2], ['rollpath', 5], ['bellp', 5], ['mote', 5], ['pull', 5], ['chaos', 5], ['crimson', 5]];
    for (const [kind, age] of live) {
      const r = paint(kind, age);
      expect(r.keep, kind).toBe(true);
      expect(r.under.length + r.glow.length, kind).toBe(LIVE_CALLS[kind]);
      const late = paint(kind, 1000);
      expect(late.keep, kind).toBe(false);
      expect(late.under.length + late.glow.length, kind).toBe(0);
    }
  });
});
