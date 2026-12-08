import { describe, expect, it } from 'vitest';
import { CLOUDS, cloudShadow, mountCloudShadows } from './terrain-clouds';

describe('air stage cloud shadows', () => {
  it('drift across the floor over time and hold still under reduced motion', () => {
    for (let k = 0; k < CLOUDS; k++) {
      expect(cloudShadow(k, 40, false).x).not.toBe(cloudShadow(k, 0, false).x);
      expect(cloudShadow(k, 40, true)).toEqual(cloudShadow(k, 0, true));
      expect(cloudShadow(k, 7, false)).toEqual(cloudShadow(k, 7, false));
    }
  });

  it('stay on the floor band and wrap inside the world', () => {
    for (let k = 0; k < CLOUDS; k++) for (let t = 0; t < 2000; t += 37) {
      const c = cloudShadow(k, t, false);
      expect(c.x).toBeGreaterThanOrEqual(-c.w / 2);
      expect(c.x).toBeLessThanOrEqual(1920 + c.w / 2);
      expect(c.y).toBeGreaterThanOrEqual(230);
      expect(c.y).toBeLessThanOrEqual(700);
    }
  });

  it('draws only on the air stage', () => {
    let ellipses = 0;
    let cleared = 0;
    let visible = false;
    const g = {
      setDepth: () => g, clear: () => { cleared++; return g; }, setAlpha: () => g, setVisible: (v: boolean) => { visible = v; return g; },
      fillStyle: () => g, fillRect: () => g, fillEllipse: () => { ellipses++; return g; }, destroy: () => undefined,
    };
    const layer = mountCloudShadows({ add: { graphics: () => g } } as never);
    layer.update(2, 5, false, 1);
    expect(layer.count).toBe(0);
    expect(ellipses).toBe(0);
    expect(visible).toBe(false);
    layer.update(4, 5, false, 1);
    expect(layer.count).toBe(CLOUDS);
    expect(ellipses).toBeGreaterThanOrEqual(CLOUDS);
    expect(visible).toBe(true);
    expect(cleared).toBe(2);
  });
});

describe("arena-decor-nits-2 cloud count", () => {
  it("draws five cloud shadows (one more than before, subtle)", () => {
    expect(CLOUDS).toBe(5);
  });
});
