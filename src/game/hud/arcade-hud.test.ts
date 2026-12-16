import { describe, expect, it } from 'vitest';
import {
  ArcadeHudModel, CHARGE_DASH, COMBO_HOLD_MS, COMBO_POP_MS, COMBO_POP_SCALE, METER_INSET, METER_PULSE_MS, METER_W, METER_Y,
  SEGMENT_GAP, SEGMENT_H, SEGMENT_W, comboAlpha, comboLabel, comboScale, meterLabel, meterCaption, meterLabelY, meterFlashAlpha, meterSegments, meterX,
  readyGlow, superRimLayers, gapLabel, lifeTicks,
} from './arcade-hud';
import { dashSegments } from './bars';
import { CHIP_Y, SLIM_BAR_Y, SLIM_LINE_MAX, SLIM_H, chipRect, slimBar } from './slim-hud';
import { PIP_R, pips } from './round-announcer';

describe('readyGlow', () => {
  it('breathes between 0.75 and 1, steady 1 with reduced motion', () => {
    expect(readyGlow(0, true)).toBe(1);
    expect(readyGlow(0, false)).toBeCloseTo(0.75);
    expect(readyGlow(600, false)).toBeCloseTo(1);
  });
});

describe('superRimLayers', () => {
  it('keeps a solid steady edge and scales the halo by the breathe factor', () => {
    expect(superRimLayers(0.75).steady.alpha).toBeGreaterThan(0.9);
    const lo = superRimLayers(0.75).halo;
    const hi = superRimLayers(1).halo;
    expect(lo).toHaveLength(3);
    lo.forEach((l, i) => { expect(l.alpha).toBeCloseTo(0.75 * (hi[i]?.alpha ?? 0)); });
  });
});

describe('combo counter', () => {
  describe('anchor', () => {
    it('ignores anchors until a combo is live and keeps them through the hold, then clears', () => {
      const m = new ArcadeHudModel();
      const c = m.combos[0];
      m.anchorCombo(0, 1, 10, 20, 12);
      expect(c.anchored).toBe(false);
      m.update(16, [2, 0], [20, 0]);
      expect(c.live).toBe(true);
      m.anchorCombo(0, 1, 10, 20, 12);
      expect(c).toMatchObject({ anchored: true, victim: 1, ax: 10, ay: 20, laneX: 12 });
      m.update(16, [0, 0], [0, 0]);
      expect(c.live).toBe(false);
      m.anchorCombo(0, 1, 99, 99, 99);
      expect(c.ax).toBe(10);
      expect(c.anchored).toBe(true);
      m.update(COMBO_HOLD_MS, [0, 0], [0, 0]);
      expect(c).toMatchObject({ hits: 0, anchored: false, victim: -1 });
    });
    it('bumps serial on a restart, a lower count or damage, and a victim change', () => {
      const m = new ArcadeHudModel();
      const c = m.combos[0];
      m.update(16, [2, 0], [20, 0]);
      const s0 = c.serial;
      m.anchorCombo(0, 1, 1, 1, 1);
      expect(c.serial).toBe(s0);
      m.anchorCombo(0, 2, 1, 1, 1);
      expect(c.serial).toBe(s0 + 1);
      m.update(16, [3, 0], [30, 0]);
      expect(c.serial).toBe(s0 + 1);
      m.update(16, [2, 0], [40, 0]);
      expect(c).toMatchObject({ serial: s0 + 2, anchored: false, victim: -1 });
      m.update(16, [0, 0], [0, 0]);
      m.update(16, [2, 0], [10, 0]);
      expect(c.serial).toBe(s0 + 3);
    });
  });
  it('shows from 2 hits on the attacking side, pops at 3, 5 and 8, and holds 1 s after the combo ends', () => {
    const m = new ArcadeHudModel();
    const c = m.combos[0];
    m.update(16, [1, 0], [10, 0]);
    expect(c.hits).toBe(0);
    m.update(16, [2, 0], [20, 0]);
    expect(c).toMatchObject({ hits: 2, damage: 20 });
    expect(comboScale(c, false)).toBe(1);
    m.update(16, [3, 0], [29, 0]);
    expect(comboScale(c, false)).toBeGreaterThan(1);
    expect(comboScale(c, true)).toBe(1);
    m.update(COMBO_POP_MS, [3, 0], [29, 0]);
    expect(comboScale(c, false)).toBe(1);
    expect(m.combos[1].hits).toBe(0);
    m.update(COMBO_HOLD_MS - 300, [0, 0], [0, 0]);
    expect(c.hits).toBe(3);
    expect(comboAlpha(c)).toBe(1);
    m.update(150, [0, 0], [0, 0]);
    expect(comboAlpha(c)).toBeCloseTo(0.5);
    m.update(150, [0, 0], [0, 0]);
    expect(c.hits).toBe(0);
  });
  it('pop peaks at COMBO_POP_SCALE and settles on a 1 - t^2 curve with the same scale-time integral as the old linear 0.4 pop', () => {
    const c = new ArcadeHudModel().combos[0];
    c.pop = 0;
    expect(comboScale(c, false)).toBeCloseTo(1 + COMBO_POP_SCALE);
    c.pop = COMBO_POP_MS / 2;
    expect(comboScale(c, false)).toBeCloseTo(1 + COMBO_POP_SCALE * 0.75);
    let area = 0;
    for (let ms = 0; ms < COMBO_POP_MS; ms++) {
      c.pop = ms + 0.5;
      area += comboScale(c, false) - 1;
    }
    expect(area / COMBO_POP_MS).toBeCloseTo(0.2, 2);
  });
  it('labels hits and rounded damage', () => {
    expect(comboLabel(4, 41.6)).toBe('4 HITS\n42 DMG');
  });
});

describe('hyper meter', () => {
  it('captions a full meter SUPER READY', () => {
    expect(meterCaption(3000, false)).toBe('SUPER READY');
    expect(meterCaption(3000, true)).toBe('READY');
    expect(meterCaption(500, false)).toBe('SUPER 50%');
    expect(meterCaption(1000, true)).toBe('1');
  });

  it('says the bar count as a number, and MAX when full', () => {
    expect([0, 500, 999, 1000, 2999, 3000].map(meterLabel)).toEqual(['0%', '50%', '99%', '1', '2', '3 MAX']);
  });
  it('draws three segments: full ones solid, the filling one dashed (a pattern, not only colour)', () => {
    const segs = meterSegments(1500, 100);
    expect(segs.map((s) => s.x)).toEqual([100, 100 + SEGMENT_W + SEGMENT_GAP, 100 + 2 * (SEGMENT_W + SEGMENT_GAP)]);
    expect(segs.map((s) => [s.fill, s.full])).toEqual([[SEGMENT_W, true], [SEGMENT_W / 2, false], [0, false]]);
    expect(dashSegments(0, SEGMENT_W / 2, CHARGE_DASH).length).toBeGreaterThan(1);
    expect(meterSegments(3000, 0).every((s) => s.full)).toBe(true);
    expect(meterSegments(0, 0).every((s) => s.fill === 0 && !s.full)).toBe(true);
  });
  it('sits toward the centre on both sides, with clear space from the health text and the timer column', () => {
    const inner0 = slimBar(0).maxX;
    const inner1 = slimBar(1).minX;
    expect(meterX(0, inner0)).toBe(inner0 - METER_INSET - METER_W);
    expect(meterX(1, inner1)).toBe(inner1 + METER_INSET);
    // The meter sits in the slim bar's second row: under the life bar, inside the top SLIM_H px.
    expect(METER_Y).toBeGreaterThanOrEqual(slimBar(0).y + slimBar(0).lineMax / 2);
    expect(METER_Y + SEGMENT_H).toBeLessThanOrEqual(SLIM_H);
    // The round pips (the widest part of the centre column) end well before either meter.
    const xs = pips([0, 0]).map((p) => p.x);
    expect(Math.min(...xs) - PIP_R - (meterX(0, inner0) + METER_W)).toBeGreaterThanOrEqual(4);
    expect(meterX(1, inner1) - (Math.max(...xs) + PIP_R)).toBeGreaterThanOrEqual(4);
  });
  it('tracks the sim value; a full meter pulses once a second (steady with reduced motion)', () => {
    const m = new ArcadeHudModel();
    m.update(16, [0, 0], [0, 0], [1200, 3000]);
    expect(m.meters.map((x) => x.value)).toEqual([1200, 3000]);
    expect(meterFlashAlpha(m.meters[0], false)).toBe(1);
    const pulses: number[] = [];
    for (let ms = 0; ms < METER_PULSE_MS * 2; ms += 100) {
      pulses.push(meterFlashAlpha(m.meters[1], false));
      expect(meterFlashAlpha(m.meters[1], true)).toBe(1);
      m.update(100, [0, 0], [0, 0], [1200, 3000]);
    }
    // Dims (one flash) at most twice in 2 s: well under 3 flashes per second.
    const flashes = pulses.filter((a, i) => a < 1 && (pulses[i - 1] ?? 1) === 1).length;
    expect(flashes).toBe(2);
    m.update(16, [0, 0], [0, 0], [1200, 0]);
    expect(m.meters[1]).toMatchObject({ value: 0, full: 0 });
    m.update(16, [0, 0], [0, 0]);
    expect(m.meters.map((x) => x.value)).toEqual([0, 0]);
  });
});

describe('SUPER label vs bench portraits (qa-r12, phone landscape)', () => {
  const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const floor = SLIM_BAR_Y + SLIM_LINE_MAX / 2;
  const mid = METER_Y + SEGMENT_H / 2;

  it('keeps the label level with the segments when it is small, lifts it when tall, and never crosses the life bar', () => {
    expect(meterLabelY(mid, 14, CHIP_Y, floor)).toBe(mid);
    expect(meterLabelY(mid, 24, CHIP_Y, floor)).toBe(CHIP_Y - 5 - 12);
    expect(meterLabelY(mid, 60, CHIP_Y, floor)).toBe(floor + 30);
  });

  it('the phone-sized label (about 21 px tall) clears the bench portraits and their frames, both sides, every chip', () => {
    const h = 21;
    for (const team of [0, 1]) {
      const inner = team === 0 ? slimBar(0).maxX : slimBar(1).minX;
      const x = meterX(team, inner);
      const y = meterLabelY(mid, h, CHIP_Y, floor);
      const w = 120; // "SUPER 100%" at the boosted size, generous
      const label = { x: team === 0 ? x - 8 - w : x + METER_W + 8, y: y - h / 2, w, h };
      for (let i = 0; i < 2; i++) {
        const c = chipRect(team, i);
        expect(overlap(label, { x: c.x - 2, y: c.y - 2, w: c.size + 4, h: c.size + 4 })).toBe(false);
      }
      expect(label.y).toBeGreaterThanOrEqual(floor);
    }
  });
});

describe('lifeTicks', () => {
  it('draws a notch per 100 HP and none at full', () => {
    expect(lifeTicks(297, 120, 580)).toHaveLength(2);
    expect(lifeTicks(540, 120, 580)).toHaveLength(5);
    expect(lifeTicks(591, 120, 580)).toHaveLength(5);
    expect(lifeTicks(600, 120, 580)).toHaveLength(5);
    expect(lifeTicks(100, 120, 580)).toHaveLength(0);
  });
  it('shows the pool by notches on equal tracks (WP-HF1: 228 HP is 2, 455 HP is 4)', () => {
    expect(lifeTicks(228, 120, 580)).toHaveLength(2);
    expect(lifeTicks(455, 120, 580)).toHaveLength(4);
  });
  it('places notches proportionally from the zero end', () => {
    const t = lifeTicks(400, 0, 400);
    expect(t).toEqual([100, 200, 300]);
  });
  it('doubles the step instead of cluttering', () => {
    const t = lifeTicks(2500, 0, 460);
    expect(t.length).toBeGreaterThan(0);
    expect(t.length).toBeLessThanOrEqual(12);
    const gaps = t.slice(1).map((x, i) => x - (t[i] ?? 0));
    for (const g of gaps) expect(g).toBeGreaterThanOrEqual(8);
    // A narrow bar (a phone chip) widens the step on the minimum gap alone.
    expect(lifeTicks(600, 0, 30)).toEqual([10, 20]);
  });
  it('works for a mirrored bar', () => {
    expect(lifeTicks(300, 300, 0)).toEqual([200, 100]);
    expect(lifeTicks(0, 0, 100)).toEqual([]);
  });
});

describe('gapLabel', () => {
  it('names the last hero in the K.O. gap and is blank only when there was none', () => {
    expect(gapLabel({ name: 'Curomo' }, false)).toBe('Curomo  K.O.');
    expect(gapLabel(undefined, false)).toBe('');
    expect(gapLabel({ name: 'Curomo' }, true)).toBe('');
  });
});

describe("ArcadeHudModel.assist", () => {
  it("starts empty so no assist indicator is drawn", () => {
    expect(new ArcadeHudModel().assist).toEqual([]);
  });
});
