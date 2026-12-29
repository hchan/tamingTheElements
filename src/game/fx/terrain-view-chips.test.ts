import { describe, expect, it } from 'vitest';
import { SimEventKind } from '@core/index';
import { CHIP_MARGIN, SLOT_HOLD } from './terrain-fx';
import { CHIP_DEPTH, LABEL_DEPTH } from './terrain-view';
import { PAINT, PATCHES, TILES, ev, mount } from './terrain-view-testkit';
import { COMBO_RECTS_KEY } from '../hud/arcade-hud';
import { GEM_RADIUS, GEM_SPOTS_KEY } from './gem-boxes';

describe('terrain view (fake scenes)', () => {
  it('hides the chips while the super cut-in band is up and brings them back after', () => {
    const m = mount();
    m.feed(100);
    for (let i = 0; i < 400; i++) m.frame(16);
    expect(m.state().chips[1]?.alpha ?? 0).toBeGreaterThan(0); // chip 1 is the middle patch's: the only one shown (chipOwner)
    m.hud.scene.registry.set('tte.cut', true);
    m.frame();
    expect(m.state().chips[1]?.alpha).toBe(0);
    m.hud.scene.registry.set('tte.cut', false);
    m.frame();
    expect(m.state().chips[1]?.alpha ?? 0).toBeGreaterThan(0);
  });

  it('a floor chip hides while the combo tally is over it, so the tally never crosses its words', () => {
    // A camera at zoom 1 showing world 0..1280: world px and HUD px are the same here.
    const m = mount({ camera: { midPoint: { x: 640 }, scrollX: 0, scrollY: 0, width: 1280, height: 720, zoom: 1 } });
    Object.assign(m.arena.scene.scale, { height: 720 });
    m.feed(100);
    for (let i = 0; i < 400; i++) m.frame(16);
    const chip = m.state().chips[1];
    if (!chip) throw new Error('no chip');
    expect(chip.alpha).toBeGreaterThan(0);
    const tally = { x: chip.x + chip.w / 2 - 70, y: chip.y - 40, w: 140, h: 66 };
    m.hud.scene.registry.set(COMBO_RECTS_KEY, [tally]);
    m.frame();
    expect(m.state().chips[1]?.alpha).toBe(0);
    m.hud.scene.registry.set(COMBO_RECTS_KEY, [{ ...tally, y: chip.y + chip.h + 4 }]); // just under it
    m.frame();
    expect(m.state().chips[1]?.alpha ?? 0).toBeGreaterThan(0);
    m.hud.scene.registry.set(COMBO_RECTS_KEY, []);
    m.frame();
    expect(m.state().chips[1]?.alpha ?? 0).toBeGreaterThan(0);
  });

  it.each([{ reduceMotion: false, highContrast: false }, { reduceMotion: true, highContrast: true }])(
    'a floor chip never lies under a drawn element gem, so a gem is never drawn over its words (%o)',
    (opts) => {
      const m = mount({ reduceMotion: opts.reduceMotion, x: 1500, y: 100 });
      m.prefs.highContrast = opts.highContrast;
      m.feed(100);
      for (let i = 0; i < 400; i++) m.frame(16);
      const home = m.state().chips[1];
      if (!home) throw new Error('no chip');
      expect(home.alpha).toBeGreaterThan(0);
      const gem = { x: home.x + home.w / 2, y: home.y + home.h / 2 };
      const under = (): boolean => {
        const c = m.state().chips[1];
        return c !== undefined && c.alpha > 0 && c.x < gem.x + GEM_RADIUS && c.x + c.w > gem.x - GEM_RADIUS && c.y < gem.y + GEM_RADIUS && c.y + c.h > gem.y - GEM_RADIUS;
      };
      m.arena.scene.registry.set(GEM_SPOTS_KEY, [gem]);
      m.frame();
      expect(under()).toBe(false);
      expect(m.state().chips[1]?.alpha ?? 0).toBeGreaterThan(0); // it moved to the patch's other side
      // A second gem on that other side: nowhere left, so the words step aside.
      const other = m.state().chips[1];
      if (!other) throw new Error('no chip');
      m.arena.scene.registry.set(GEM_SPOTS_KEY, [gem, { x: other.x + other.w / 2, y: other.y + other.h / 2 }]);
      m.frame();
      expect(m.state().chips[1]?.alpha).toBe(0);
      m.arena.scene.registry.set(GEM_SPOTS_KEY, []);
      for (let i = 0; i < 120; i++) m.frame(16);
      expect(m.state().chips[1]?.alpha ?? 0).toBeGreaterThan(0);
    },
  );

  it('only one chip shows (the patch nearest the middle): repeated plates are hidden, the labels and layout stay (qa-r112)', () => {
    const m = mount();
    m.feed(100);
    for (let i = 0; i < 5; i++) m.frame(16);
    expect(m.state().chips.map((c) => c.alpha > 0)).toEqual([false, true]);
    expect(m.state().labels).toEqual(['FIRE x2', 'FIRE x2']);
    expect(m.arena.made.filter((o) => o.kind === 'graphics' && o.depth === CHIP_DEPTH && o.visible)).toHaveLength(1);
  });

  it('tile floor: requests the atlas when missing, builds one layer once it is there, re-fills it on a stage swap', () => {
    const missing = mount();
    missing.frame();
    expect(missing.arena.loads).toEqual([TILES, PAINT, 'stagebg']); // the floor atlases and the stage backdrop atlas
    expect(missing.arena.layers).toHaveLength(0);

    const m = mount({ atlas: true });
    expect(m.arena.loads).toEqual(['stagebg']);
    m.frame();
    m.frame();
    expect(m.arena.layers).toHaveLength(1);
    const paint = m.arena.made.filter((o) => o.kind === 'image' && o.texture.key === PAINT);
    expect(paint).toHaveLength(2); // the painted floor under the layer, and its mirrored copy below the arena
    expect(paint[0]?.visible).toBe(true);
    const layer = m.arena.layers[0];
    expect(layer?.data).toHaveLength(17); // 23 rows less the 6 under the stage backdrop band (WALL_Y)
    expect(layer?.data[0]).toHaveLength(60); // 1920 / 32: the wide Arcade arena (WP 38d)
    expect(layer?.data.flat().every((v) => v >= 0 && v < 8)).toBe(true); // the fire row of the atlas
    expect(layer?.puts).toHaveLength(0);
    m.arcade.stage = 2;
    m.frame();
    m.frame();
    expect(m.arena.layers).toHaveLength(1);
    expect(layer?.puts).toHaveLength(1);
    expect(layer?.puts[0]?.flat().every((v) => v >= 8 && v < 16)).toBe(true); // the water row
  });

  it('draws each patch with its word, the stage backdrop and, for a fire hero in a fire patch, the FIRE x2 badge', () => {
    const m = mount();
    m.frame();
    expect(m.state()).toMatchObject({ stage: 1, patches: 2, labels: ['FIRE x2', 'FIRE x2'], backdrop: 'fire', badge: 'FIRE x2', alpha: 1 });
    expect(m.state().rects).toEqual(PATCHES);
    const floor = m.arena.made.filter((o) => o.kind === 'graphics')[1];
    expect(floor?.calls).toContain('strokePoints'); // the scorch cracks
    expect(m.arena.made.filter((o) => o.kind === 'image')[0]?.texture.key).toBe('bg:fire');
    // The badge is in the Hud scene.
    expect(m.hud.made.some((o) => o.kind === 'text' && o.text === 'FIRE x2' && o.visible)).toBe(true);
  });

  // Unit twin of tests/e2e/arcade-terrain.spec.ts "backdrop = [fire, water, earth, air][stage - 1], one word label per patch" (e2e-trophy-move-arcade-view-1223).
  it.each([[1, 'fire'], [2, 'water'], [3, 'earth'], [4, 'air']] as const)('stage %i draws the %s backdrop with one label per patch', (stage, backdrop) => {
    const m = mount();
    m.arcade.stage = stage;
    m.feed(1);
    m.frame();
    const st = m.state();
    expect(st).toMatchObject({ stage, backdrop, patches: 2 });
    expect(st.labels).toHaveLength(2);
    expect(st.labels.every((l) => l.length > 2)).toBe(true);
  });

  it('chip plates and words draw under every fighter layer (lowest -0.6), word above its plate, on all four stages (qa-r40)', () => {
    for (const stage of [1, 2, 3, 4]) {
      const m = mount();
      m.arcade.stage = stage;
      m.feed(1);
      m.frame();
      const { chipDepth, labelDepth } = m.state();
      expect([chipDepth, labelDepth]).toEqual([CHIP_DEPTH, LABEL_DEPTH]);
      expect(labelDepth).toBeLessThan(-0.6);
      expect(chipDepth).toBeLessThan(labelDepth);
      // The real objects carry those depths (not just the probe).
      const objs = m.arena.made.filter((o) => (o.kind === 'text' && o.depth === LABEL_DEPTH) || (o.kind === 'graphics' && o.depth === CHIP_DEPTH));
      expect(objs.length).toBeGreaterThanOrEqual(2);
      expect(m.arena.made.filter((o) => (o.kind === 'text' || o.kind === 'graphics') && o.depth > -0.7 && o.depth < -0.6 && o.depth !== LABEL_DEPTH && o.depth !== CHIP_DEPTH)).toEqual([]);
    }
  });

  it('a chip that appears with a fighter already on it starts faint (no visible fade-down over the character)', () => {
    const m = mount({ x: 520, y: 340 }); // on the middle patch, whose chip is the one shown (chipOwner)
    m.feed(1);
    m.frame();
    const chips = m.arena.made.filter((o) => o.kind === 'graphics' && o.depth === CHIP_DEPTH && o.visible);
    expect(chips.length).toBeGreaterThan(0);
    expect(Math.min(...chips.map((c) => c.alpha))).toBeLessThanOrEqual(0.2);
  });

  describe('chip alpha (CHIP-FADE-1)', () => {
    const shown = (m: ReturnType<typeof mount>): number[] => m.state().chips.filter((c) => c.alpha > 0).map((c) => c.alpha);

    it('the hint clock starts when the words first show, not under the FIGHT banner', () => {
      const m = mount({ x: 20, y: 600 });
      m.feed(100, [ev(SimEventKind.fight, 100)]);
      m.frame();
      expect(shown(m)).toEqual([]); // hidden under the banner, and nothing stamped
      m.feed(300);
      m.frame(); // first shown: the stamp
      for (let i = 0; i < 4; i++) m.frame();
      expect(Math.min(...shown(m))).toBe(1);
      m.feed(300 + 191);
      m.frame();
      expect(Math.min(...shown(m))).toBe(1); // opaque to the end, not half faded
      m.feed(300 + 200);
      m.frame();
      expect(shown(m)).toEqual([]);
    });

    it('a chip that flips to the clear slot lands opaque', () => {
      const m = mount({ patches: [400, 400, 80, 80], count: 1, x: 20, y: 600 });
      for (let i = 0; i < 8; i++) m.frame();
      const base = m.state().chips[0];
      if (!base) throw new Error('no chip');
      m.hero.x = base.x + base.w / 2 - 40;
      m.hero.y = base.y + base.h + 24 + 40;
      m.frame();
      const c = m.state().chips[0];
      expect(c?.slot).toBe(1);
      expect(c?.alpha).toBeGreaterThanOrEqual(0.9);
    });

    it('the ease back up depends on elapsed time, not on the frame count', () => {
      const run = (frames: number, delta: number): number => {
        const m = mount({ patches: [400, 400, 80, 80], count: 1 });
        m.hero.h = 400; // spans both slots: the chip stays and fades to the 0.15 floor
        m.hero.x = 400;
        m.hero.y = 250;
        for (let i = 0; i < 8; i++) m.frame();
        expect(m.state().chips[0]?.alpha).toBeLessThanOrEqual(0.2);
        m.hero.h = 80;
        m.hero.x = 20;
        m.hero.y = 600;
        for (let i = 0; i < frames; i++) m.frame(delta);
        return m.state().chips[0]?.alpha ?? 0;
      };
      expect(run(1, 16)).toBeCloseTo(run(2, 8), 5);
      expect(run(6, 16)).toBeGreaterThanOrEqual(0.9);
    });
  });

  describe('floor chips stay whole and off heads (FLOOR-TAGS-1)', () => {
    const cam = (scrollX: number, zoom: number): Record<string, unknown> => ({ midPoint: { x: scrollX + 640 }, scrollX, scrollY: 0, width: 1280, height: 720, zoom });
    /** The chip rect of chip `i` and whether it meets a box. */
    const meets = (c: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
      c.x < b.x + b.w && c.x + c.w > b.x && c.y < b.y + b.h && c.y + c.h > b.y;
    // Upper patch (top 300) at the left wall, lower patch (top 500) at the right wall of a 1920 arena.
    const WALLS = [0, 300, 80, 80, 1700, 500, 80, 80];

    it('at the left wall the chip stays at least CHIP_MARGIN inside the view; far chips and a fake camera without zoom keep today\'s spot', () => {
      const m = mount({ camera: cam(0, 1), patches: WALLS, y: 600, x: 900 });
      m.frame();
      const c = m.state().chips[0];
      expect(c?.x).toBeGreaterThanOrEqual(CHIP_MARGIN);
      // The right patch is outside the 1280 view: it keeps its own centre.
      expect((m.state().chips[1]?.x ?? 0) + (m.state().chips[1]?.w ?? 0) / 2).toBe(1740);
      const plain = mount({ patches: WALLS, y: 600, x: 900 });
      plain.frame();
      // The chip is centred on its patch whatever its width (the element icon widened it past 100).
      expect((plain.state().chips[1]?.x ?? 0) + (plain.state().chips[1]?.w ?? 0) / 2).toBe(1740);
      expect(plain.state().view).toMatchObject({ x: 0, w: 1920 });
    });

    it('at the right wall the chip stays at least CHIP_MARGIN inside the view (terrain-chips-water.spec edge-right)', () => {
      const m = mount({ camera: cam(640, 1), patches: [0, 300, 80, 80, 1840, 500, 80, 80], y: 600, x: 900 });
      m.frame();
      const v = m.state().view;
      const c = m.state().chips[1];
      expect(v.x + v.w).toBe(1920);
      expect((c?.x ?? 0) + (c?.w ?? 0)).toBeLessThanOrEqual(v.x + v.w - CHIP_MARGIN);
    });

    it('in the punch zoom (1.15) every shown chip is inside the narrower view', () => {
      const m = mount({ camera: cam(500, 1.15), patches: [640, 300, 80, 80, 1000, 500, 80, 80], y: 600, x: 900 });
      m.frame();
      const v = m.state().view;
      expect(v.w).toBeCloseTo(1280 / 1.15, 5);
      for (const c of m.state().chips) {
        expect(c.x).toBeGreaterThanOrEqual(v.x + CHIP_MARGIN - 1e-6);
        expect(c.x + c.w).toBeLessThanOrEqual(v.x + v.w - CHIP_MARGIN + 1e-6);
      }
    });

    it('a drawn head over the base slot (sim box outside the old window) flips the chip, which then misses every body', () => {
      // Chip of patch 0: above it. Head of an 80 px hero at 2x reaches 80 px above its sim top: stand 50 px below the chip's old window.
      const m = mount({ patches: [400, 400, 80, 80], count: 1 });
      m.frame();
      const base = m.state().chips[0];
      if (!base) throw new Error('no chip');
      m.hero.x = base.x + base.w / 2 - 40;
      m.hero.y = base.y + base.h + 24 + 40;
      for (let i = 0; i < 4; i++) m.frame();
      const s = m.state();
      expect(s.chips[0]?.slot).toBe(1);
      for (const b of s.bodies) expect(meets(s.chips[0] ?? base, b)).toBe(false);
      expect(s.chips[0]?.y).not.toBe(base.y);
    });

    it('both slots covered: the chip stays put and fades out of the way', () => {
      const m = mount({ patches: [400, 400, 80, 80], count: 1 });
      m.frame();
      const base = m.state().chips[0];
      if (!base) throw new Error('no chip');
      // A tall box spanning both sides of the patch.
      m.hero.h = 400;
      m.hero.w = 80;
      m.hero.x = 400;
      m.hero.y = 250;
      for (let i = 0; i < 6; i++) m.frame();
      expect(m.state().chips[0]?.slot).toBe(0);
      expect(m.state().chips[0]?.alpha).toBeLessThanOrEqual(0.2);
    });

    it('returns to the base slot only after SLOT_HOLD clear frames, and a fighter on the boundary does not flip-flop', () => {
      const m = mount({ patches: [400, 400, 80, 80], count: 1 });
      m.frame();
      const base = m.state().chips[0];
      if (!base) throw new Error('no chip');
      const onHead = { x: base.x + base.w / 2 - 40, y: base.y + base.h + 24 + 40 };
      m.hero.x = onHead.x;
      m.hero.y = onHead.y;
      m.frame();
      expect(m.state().chips[0]?.slot).toBe(1);
      m.hero.x = 20;
      m.hero.y = 600;
      for (let i = 1; i < SLOT_HOLD; i++) {
        m.frame();
        expect(m.state().chips[0]?.slot).toBe(1);
      }
      m.frame();
      expect(m.state().chips[0]?.slot).toBe(0);
      // Boundary: toggle the head every frame; the chip flips once and never comes back.
      m.hero.x = onHead.x;
      m.hero.y = onHead.y;
      m.frame();
      expect(m.state().chips[0]?.slot).toBe(1);
      for (let i = 0; i < 40; i++) {
        if (i % 2 === 0) { m.hero.x = 20; m.hero.y = 600; } else { m.hero.x = onHead.x; m.hero.y = onHead.y; }
        m.frame();
        expect(m.state().chips[0]?.slot).toBe(1);
      }
    });
  });

});
