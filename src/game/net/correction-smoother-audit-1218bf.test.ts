import { describe, expect, it } from 'vitest';
import { CorrectionSmoother } from './correction-smoother';
import { CORRECTION_DECAY, CORRECTION_MAX_PX, CORRECTION_MIN_PX } from './online-tuning';

const at = (x: number, y = 0, px = x, py = y) => ({ x, y, px, py });

describe('correction-smoother audit 1218bf', () => {
  it('ignores a mispredict under the minimum and blends one at the minimum', () => {
    const s = new CorrectionSmoother();
    s.begin(0, 1); s.apply(1, at(100));
    s.begin(1, 2); const a = at(100 + CORRECTION_MIN_PX - 1); s.apply(1, a);
    expect(a.x).toBe(100 + CORRECTION_MIN_PX - 1);
    const t = new CorrectionSmoother();
    t.begin(0, 1); t.apply(1, at(100));
    t.begin(1, 2); const b = at(100 - CORRECTION_MIN_PX); t.apply(1, b);
    expect(b.x).toBeCloseTo(100 - CORRECTION_MIN_PX + CORRECTION_MIN_PX * CORRECTION_DECAY, 9);
    expect(b.px).toBeCloseTo(b.x, 9);
  });
  it('corrects the y axis and shifts py with it', () => {
    const s = new CorrectionSmoother();
    s.begin(0, 1); s.apply(1, at(0, 100));
    s.begin(1, 2); const c = at(0, 80, 0, 80); s.apply(1, c);
    expect(c.y).toBeCloseTo(80 + 20 * CORRECTION_DECAY, 9);
    expect(c.py).toBeCloseTo(c.y, 9);
    expect(c.x).toBe(0);
  });
  it('drops a gap just over the maximum and scales normal motion by ticks advanced', () => {
    const s = new CorrectionSmoother();
    s.begin(0, 1); s.apply(1, at(100, 0, 98));
    s.begin(1, 4); // 3 ticks on at 2 px/tick: old history would draw 100 + 6 = 106
    const ok = at(106, 0, 104); s.apply(1, ok);
    expect(ok.x).toBe(106);
    const t = new CorrectionSmoother();
    t.begin(0, 1); t.apply(1, at(100));
    t.begin(1, 2); const far = at(100 + CORRECTION_MAX_PX + 1); t.apply(1, far);
    expect(far.x).toBe(100 + CORRECTION_MAX_PX + 1);
    const u = new CorrectionSmoother();
    u.begin(0, 1); u.apply(1, at(100));
    u.begin(1, 2); const edge = at(100 + CORRECTION_MAX_PX); u.apply(1, edge); // exactly the max still blends
    expect(edge.x).toBeCloseTo(100 + CORRECTION_MAX_PX - CORRECTION_MAX_PX * CORRECTION_DECAY, 9);
  });
  it('drops the offset once it decays under half a pixel and clear() forgets everything', () => {
    const s = new CorrectionSmoother();
    s.begin(0, 1); s.apply(1, at(100));
    s.begin(1, 2); s.apply(1, at(97));
    let last = 0;
    for (let i = 0; i < 40; i++) { s.begin(1, 3 + i); const d = at(97); s.apply(1, d); last = d.x; }
    expect(last).toBe(97);
    s.begin(1, 50); s.apply(1, at(97));
    s.clear();
    s.begin(2, 51); const e = at(50); s.apply(1, e);
    expect(e.x).toBe(50); // no remembered position after clear
  });
});
