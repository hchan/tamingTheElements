import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '@core/index';
import { BELL_SPRITE, BELL_TICKS, MOTE_SPEED, MOTE_SPRITE, MOTE_TICKS, PULL_DRAG, PULL_REACH, PULL_SPEED, PULL_SPRITE, PULL_TICKS, abyssalPull, bellPulse, paintBell, paintMote, paintPull, staticMote } from './hyalia-zephra-abyssor-fx';
import { recordGfx, type GfxCall } from './record-gfx-testkit';

const def = (sprite: string) => ALL_ABILITIES.find((a) => a.sprite === sprite);

describe('hyalia / zephra / abyssor cast fx', () => {
  it('constants match the sim defs', () => {
    expect(def(MOTE_SPRITE)?.speed).toBe(MOTE_SPEED);
    expect(def(PULL_SPRITE)?.speed).toBe(PULL_SPEED);
    expect(def(PULL_SPRITE)?.hoverStopPx).toBe(PULL_REACH);
    expect(def(PULL_SPRITE)?.pullPx).toBe(PULL_DRAG);
    expect(def(BELL_SPRITE)?.id).toBe('bell-pulse');
  });
  it('each is drawn while live and gone after its ticks', () => {
    const first = bellPulse(0, 0, 0, false);
    expect(first?.motes).toHaveLength(10);
    expect(first?.rings).toEqual([]);
    expect(first?.motes.length).toBe(10);
    expect(bellPulse(0, 0, 0, true)?.rings.length).toBe(3);
    expect(bellPulse(0, 0, 10, false)?.rings.length).toBeGreaterThan(0);
    expect(bellPulse(0, 0, BELL_TICKS + 1, false)).toBeUndefined();
    expect(staticMote(0, 0, 0, 5, false)?.bolt.length).toBe(16);
    expect(staticMote(0, 0, 0, MOTE_TICKS + 1, false)).toBeUndefined();
    expect(abyssalPull(0, 0, 0, 5, false)?.tendril.length).toBe(30);
    expect(abyssalPull(0, 0, 0, PULL_TICKS + 1, false)).toBeUndefined();
  });
  it('bell rings widen over time', () => {
    const early = bellPulse(0, 0, 4, false)?.rings[0]?.r ?? 0;
    const late = bellPulse(0, 0, 20, false)?.rings[0]?.r ?? 0;
    expect(late).toBeGreaterThan(early);
  });
  it('mote flies the way the caster faces', () => {
    expect(staticMote(0, 0, 0, 10, false)?.head.x).toBeGreaterThan(0);
    expect(staticMote(0, 0, 4, 10, false)?.head.x).toBeLessThan(0);
  });
  it('pull lashes out to its reach, then hauls back', () => {
    const tipX = (age: number): number => abyssalPull(0, 0, 0, age, false)?.tip.x ?? 0;
    expect(tipX(10)).toBeGreaterThan(tipX(4));
    expect(tipX(20)).toBeGreaterThan(PULL_REACH * 0.9);
    expect(tipX(PULL_TICKS)).toBeLessThan(tipX(20) - PULL_DRAG / 2);
    expect(abyssalPull(0, 0, 4, 10, false)?.tip.x).toBeLessThan(0);
  });
  it('reduced motion holds still', () => {
    expect(bellPulse(5, 5, 1, true)).toEqual(bellPulse(5, 5, 20, true));
    expect(staticMote(5, 5, 0, 1, true)).toEqual(staticMote(5, 5, 0, 20, true));
    expect(abyssalPull(5, 5, 0, 1, true)).toEqual(abyssalPull(5, 5, 0, 20, true));
  });

  describe('painters', () => {
    const rec = () => recordGfx<number>();
    const of = (calls: GfxCall<number>[], fn: string): GfxCall<number>[] => calls.filter((c) => c.fn === fn);
    const mustGet = <T,>(v: T | undefined): T => {
      if (v === undefined) throw new Error('model missing');
      return v;
    };

    it('paintBell strokes two ellipses on gfx and one on glow per ring', () => {
      const b = mustGet(bellPulse(30, 40, 10, false));
      const { gfx, calls } = rec();
      const g = rec();
      paintBell(gfx, g.gfx, b);
      expect(b.rings.length).toBeGreaterThan(0);
      expect(of(calls, 'strokeEllipse').length).toBe(2 * b.rings.length);
      expect(of(g.calls, 'strokeEllipse').length).toBe(b.rings.length);
      for (const c of [...of(calls, 'strokeEllipse'), ...of(g.calls, 'strokeEllipse')]) {
        expect(c.args.slice(0, 2)).toEqual([30, 40]);
      }
      b.rings.forEach((r, i) => {
        expect(of(g.calls, 'strokeEllipse')[i]?.args).toEqual([30, 40, r.r * 2, r.r * 1.5]);
      });
      expect(of(g.calls, 'fillCircle').length).toBe(2 * b.motes.length);
    });
    it('paintMote strokes the bolt 3x on gfx, 1x on glow, head circle at the head', () => {
      const m = mustGet(staticMote(0, 0, 0, 2, false));
      const { gfx, calls } = rec();
      const g = rec();
      paintMote(gfx, g.gfx, m);
      expect(of(calls, 'strokePoints').length).toBe(3);
      expect(of(g.calls, 'strokePoints').length).toBe(1);
      const circles = of(g.calls, 'fillCircle');
      expect(circles[0]?.args).toEqual([m.head.x, m.head.y, m.head.r * 2.2]);
      expect(circles[1]?.args).toEqual([m.head.x, m.head.y, m.head.r]);
      expect(circles.length).toBe(2 + 2 * m.sparks.length);
    });
    it('paintPull fills one circle per sucker plus the tip, glow tip is 2.4x', () => {
      const p = mustGet(abyssalPull(0, 0, 0, 2, false));
      const { gfx, calls } = rec();
      const g = rec();
      paintPull(gfx, g.gfx, p);
      expect(p.suckers.length).toBeGreaterThan(0);
      const circles = of(calls, 'fillCircle');
      expect(circles.length).toBe(p.suckers.length + 1);
      expect(circles[circles.length - 1]?.args).toEqual([p.tip.x, p.tip.y, p.tip.r]);
      expect(of(calls, 'strokePoints').length).toBe(3);
      expect(of(g.calls, 'strokePoints').length).toBe(1);
      expect(of(g.calls, 'fillCircle')[0]?.args).toEqual([p.tip.x, p.tip.y, p.tip.r * 2.4]);
    });
    it('alpha 0 paints nothing visible', () => {
      const alphas = (calls: GfxCall<number>[]): number[] => calls.filter((c) => c.fn === 'lineStyle' || c.fn === 'fillStyle').map((c) => c.args[c.fn === 'lineStyle' ? 2 : 1] as number);
      const cases: [string, (a: ReturnType<typeof rec>, b: ReturnType<typeof rec>) => void][] = [
        ['bell', (a, b) => { paintBell(a.gfx, b.gfx, { ...mustGet(bellPulse(0, 0, 10, false)), alpha: 0 }); }],
        ['mote', (a, b) => { paintMote(a.gfx, b.gfx, { ...mustGet(staticMote(0, 0, 0, 2, false)), alpha: 0 }); }],
        ['pull', (a, b) => { paintPull(a.gfx, b.gfx, { ...mustGet(abyssalPull(0, 0, 0, 2, false)), alpha: 0 }); }],
      ];
      for (const [name, run] of cases) {
        const a = rec();
        const b = rec();
        run(a, b);
        const all = [...alphas(a.calls), ...alphas(b.calls)];
        expect(all.length, name).toBeGreaterThan(0);
        expect(all.every((v) => v === 0), name).toBe(true);
      }
    });
  });
});
