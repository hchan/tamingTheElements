import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '@core/index';
import manifest from '../assets/manifest.generated.json';
import { harness, sheetsWith } from './pose-layer-test-kit';

// A pose sheet is the one fighter picture fetched after the fight has started. One that fails (or never arrives) never
// completes, so the fighter must stay on the walk-cycle art Preload required, never hidden.
describe('a pose sheet that never arrives', () => {
  it('leaves the fighter drawn from the walk-cycle art for as long as the fight runs, asked for once', () => {
    const h = harness({ arcade: true, vy: 0, sheets: sheetsWith([['idle', 'E'], ['walk', 'E']]), missing: ['sheet:circusOfSlime'] });
    for (let i = 0; i < 600; i++) {
      h.step(1000 / 60);
      expect(h.img.visible).toBe(true);
      expect(h.img.alpha).toBeGreaterThan(0);
      expect(h.img.texture.key).not.toMatch(/^sheet:/);
      expect(h.img.frame.name).toMatch(/^right[0-3]$/);
    }
    expect(h.loader.loads).toHaveLength(1);
    expect(h.layer.sheetProbe().loaded).toEqual([]);
  });

  it('every hero has that walk-cycle art to fall back on', () => {
    const art = manifest.mapSprites as Readonly<Record<string, { leftFrames?: readonly unknown[]; rightFrames?: readonly unknown[] }>>;
    const without = CHARACTERS.filter((c) => !art[c.sprite]?.leftFrames?.length || !art[c.sprite]?.rightFrames?.length).map((c) => c.sprite);
    expect(without).toEqual([]);
  });
});
