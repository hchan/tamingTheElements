import { describe, expect, it } from 'vitest';
import { EntityFlag, SimEventKind } from '@core/index';
import { SPEED, type Harness, harness, sheetsWith } from './pose-layer-test-kit';

describe('sprite sheets (FUN-DESIGN 2.16 step 3)', () => {
  it('the shipped manifest (no atlases) loads nothing and draws the legacy art exactly as before', () => {
    for (const vx of [0, SPEED]) {
      const h = harness({ vx, missing: ['sheet:circusOfSlime'] });
      for (let i = 0; i < 120; i++) {
        h.step(1000 / 60);
        expect(h.img.texture.key).not.toMatch(/^sheet:/);
      }
      expect(h.loader.loads).toEqual([]);
      expect(h.layer.sheetProbe().loaded).toEqual([]);
    }
  });

  it("loads a character's atlas lazily, once, and switches to it when the file completes", () => {
    const h = harness({ vx: 0, sheets: sheetsWith([['idle', 'E']]), missing: ['sheet:circusOfSlime'] });
    for (let i = 0; i < 10; i++) h.step(16);
    expect(h.loader.loads).toEqual(['sheet:circusOfSlime /base/assets/img/sheets/circusOfSlime.png']);
    expect(h.img.frame.name).toBe('right0');
    h.loader.missing.clear();
    h.loader.done.get('filecomplete-image-sheet:circusOfSlime')?.();
    h.step(16);
    expect(h.img.texture.key.replace('~grim', '')).toBe('sheet:circusOfSlime');
    expect(h.img.frame.name).toMatch(/^idle\/E#[0-3]$/);
    expect(h.loader.loads).toHaveLength(1);
    expect(h.layer.sheetProbe().loaded).toEqual(['circusOfSlime']);
  });

  it('a sheet row replaces the procedural breathing and lean: standing still is drawn unscaled and upright', () => {
    const h = harness({ vx: 0, sheets: sheetsWith([['idle', 'E']]) });
    const frames = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const baseX = h.step(1000 / 60);
      frames.add(h.img.frame.name);
      expect(h.img.rotation).toBe(0);
      expect(h.img.scaleY).toBe(1);
      expect(h.img.x).toBe(baseX);
    }
    expect([...frames].sort()).toEqual(['idle/E#0', 'idle/E#1', 'idle/E#2', 'idle/E#3']);
  });

  it('walking plays the walk row by distance with no bob or lean; west mirrors the east row; a missing row is legacy again', () => {
    const h = harness({ arcade: true, vy: 2, sheets: sheetsWith([['idle', 'E'], ['walk', 'E']]) });
    const frames = new Set<string>();
    for (let i = 0; i < 120; i++) {
      h.step(1000 / 60);
      if (i < 20) continue;
      frames.add(h.img.frame.name);
      expect(h.img.rotation).toBe(0);
      expect(h.img.scaleY).toBe(1);
      expect(h.img.flipX).toBe(false);
    }
    expect([...frames].sort()).toEqual(['walk/E#0', 'walk/E#1', 'walk/E#2', 'walk/E#3']);
    h.sim.aim = 4;
    h.step(16);
    expect(h.img.frame.name).toMatch(/^walk\/E#/);
    expect(h.img.flipX).toBe(true);
    // North has no row and nothing to mirror: back to the legacy texture, strip and lean.
    h.sim.aim = 2;
    h.step(16);
    expect(h.img.texture.key.replace('~grim', '')).toBe('map:circusOfSlime');
    expect(h.img.frame.name).toMatch(/^down\d$/);
    let leaned = false;
    for (let i = 0; i < 30; i++) { h.step(16); leaned ||= h.img.rotation !== 0; }
    expect(leaned).toBe(true);
  });

  it("KO: a sheet's ko row plays in the ghost instead of the procedural fall-over", () => {
    const h = harness({ arcade: true, vx: 0, sheets: sheetsWith([['idle', 'E'], ['ko', 'E']]) });
    for (let i = 0; i < 10; i++) h.step(16);
    h.consume([{ tick: 1, sourceId: 1, kind: SimEventKind.died, seq: 0 }]);
    h.c.flags = EntityFlag.dead;
    const ghost = h.images[1];
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      h.step(16);
      if (ghost?.visible === true) {
        seen.add(ghost.frame.name);
        expect(ghost.rotation).toBe(0);
      }
    }
    expect([...seen].sort()).toEqual(['ko/E#0', 'ko/E#1', 'ko/E#2', 'ko/E#3']);
  });
});

describe('backward walk (idea backward-walk-animation, Phase 1)', () => {
  const rows = sheetsWith([['idle', 'E'], ['walk', 'E']], 'pax');
  const run = (h: Harness, n: number, from = 0): string[] => {
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      h.step(1000 / 60);
      if (i >= from) out.push(h.img.frame.name);
    }
    return out;
  };
  const order = (names: string[]): number[] => {
    const seq: number[] = [];
    for (const n of names) {
      const k = Number(n.slice(n.lastIndexOf('#') + 1));
      if (seq[seq.length - 1] !== k) seq.push(k);
    }
    return seq;
  };
  const descending = (seq: number[]): boolean => seq.length >= 4 && seq.slice(1).every((k, i) => k === ((seq[i] ?? 0) + 3) % 4);
  const ascending = (seq: number[]): boolean => seq.length >= 4 && seq.slice(1).every((k, i) => k === ((seq[i] ?? 0) + 1) % 4);
  const backOf = (h: Harness): number => h.layer.sheetProbe().characters[0]?.back ?? 0;

  it('backing away plays the walk frames reversed', () => {
    const h = harness({ arcade: true, foeX: 600, vx: -2, sprite: 'pax', sheets: rows });
    expect(descending(order(run(h, 150, 20)))).toBe(true);
  });

  it('walking toward the foe is unchanged: forward order, no back lean', () => {
    const h = harness({ arcade: true, foeX: 600, vx: 2, sprite: 'pax', sheets: rows });
    expect(ascending(order(run(h, 150, 20)))).toBe(true);
    expect(backOf(h)).toBe(0);
  });

  it('Classic (no arcade) never reverses or leans', () => {
    const h = harness({ arcade: false, foeX: 600, vx: -2, sprite: 'pax', sheets: rows });
    expect(descending(order(run(h, 150, 20)))).toBe(false);
    expect(h.img.rotation).toBe(0);
  });

  it('reduced motion still reverses the frames but adds no rotation', () => {
    const h = harness({ arcade: true, reduced: true, foeX: 600, vx: -2, sprite: 'pax', sheets: rows });
    expect(descending(order(run(h, 150, 20)))).toBe(true);
    expect(h.img.rotation).toBe(0);
  });

  it('a held diagonal (facing changed) plays forward', () => {
    const h = harness({ arcade: true, foeX: 600, vx: -2, sprite: 'pax', sheets: rows });
    h.sim.aim = 5;
    expect(descending(order(run(h, 150, 20)))).toBe(false);
  });

  it('stunned while sliding back gives forward order and no back lean', () => {
    const h = harness({ arcade: true, foeX: 600, vx: -2, sprite: 'pax', sheets: rows });
    h.sim.stunned = true;
    expect(descending(order(run(h, 150, 20)))).toBe(false);
    expect(backOf(h)).toBe(0);
  });

  it('the lean eases in rather than snapping', () => {
    const h = harness({ arcade: true, foeX: 600, vx: -2, sprite: 'pax', sheets: sheetsWith([['idle', 'E']], 'pax') });
    h.step(16);
    const first = Math.abs(h.img.rotation);
    for (let i = 0; i < 30; i++) h.step(16);
    expect(backOf(h)).toBeGreaterThan(0.9);
    expect(first).toBeLessThanOrEqual(Math.abs(h.img.rotation));
  });

  it('the lean leans away from the foe: east foe negative rotation, west foe positive', () => {
    const east = harness({ arcade: true, foeX: 600, vx: -2, sprite: 'pax', sheets: sheetsWith([['idle', 'E']], 'pax') });
    for (let i = 0; i < 40; i++) east.step(16);
    expect(backOf(east)).toBeGreaterThan(0.9);
    expect(east.img.rotation).toBeLessThan(0);
    const west = harness({ arcade: true, foeX: 0, vx: 2, sprite: 'pax', sheets: sheetsWith([['idle', 'E']], 'pax') });
    west.sim.aim = 4;
    for (let i = 0; i < 40; i++) west.step(16);
    expect(backOf(west)).toBeGreaterThan(0.9);
    expect(west.img.rotation).toBeGreaterThan(0);
  });

  it('a baked walkBack row plays forward by distance with no back lean; without it the reversed walk row is the fallback', () => {
    const baked = sheetsWith([['idle', 'E'], ['walk', 'E'], ['walkBack', 'E']], 'pax');
    const h = harness({ arcade: true, foeX: 600, vx: -2, sprite: 'pax', sheets: baked });
    const names = run(h, 150, 20);
    expect(names.every((n) => n.startsWith('walkBack/E#'))).toBe(true);
    expect(ascending(order(names))).toBe(true);
    expect(backOf(h)).toBeGreaterThan(0.9);
    expect(h.img.rotation).toBe(0);
    // Walking toward the foe still uses the walk row.
    const fwd = harness({ arcade: true, foeX: 600, vx: 2, sprite: 'pax', sheets: baked });
    expect(run(fwd, 150, 20).every((n) => n.startsWith('walk/E#'))).toBe(true);
    // No walkBack row: Phase 1 (reversed walk row plus the lean).
    const old = harness({ arcade: true, foeX: 600, vx: -2, sprite: 'pax', sheets: rows });
    const oldNames = run(old, 150, 20);
    expect(oldNames.every((n) => n.startsWith('walk/E#'))).toBe(true);
    expect(descending(order(oldNames))).toBe(true);
    expect(old.img.rotation).toBeLessThan(0);
  });

  it('a baked walkBack row keeps its frames under reduced motion', () => {
    const h = harness({ arcade: true, reduced: true, foeX: 600, vx: -2, sprite: 'pax', sheets: sheetsWith([['idle', 'E'], ['walk', 'E'], ['walkBack', 'E']], 'pax') });
    expect(run(h, 150, 20).every((n) => n.startsWith('walkBack/E#'))).toBe(true);
    expect(h.img.rotation).toBe(0);
  });

  it('a backing winged hero stays finite (no double flap blow-up)', () => {
    const h = harness({ arcade: true, foeX: 600, vx: -2, sprite: 'sindarosa', sheets: sheetsWith([['idle', 'E'], ['walk', 'E']], 'sindarosa') });
    for (let i = 0; i < 150; i++) h.step(16);
    expect(Number.isFinite(h.img.y)).toBe(true);
    expect(Number.isFinite(h.img.rotation)).toBe(true);
  });
});
