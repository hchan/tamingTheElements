import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HudBarPainter } from './hud-bar-painter';
import type { BarGeometry, HudCharacter } from './bars';
import type { HudFlags } from './hud-ctx';
import { TRAIL_COLOR, TRAIL_HOLD_MS, slimBar } from './slim-hud';

// Moved from tests/e2e/ghost-bar-shot.spec.ts (e2e-trophy-move-shots-ghost-ccdr-1223): the pixel counts there read this drawing decision.
// Pre-hit no ghost, after a hit a ghost span from the new life to the old, drained to nothing after the hold (main bar and bench chip).

interface Line { width: number; color: number; x0: number; x1: number }

/** A Graphics stub that records each lineStyle (width, colour) and the lineBetween that follows it. */
function recorder(): { gfx: Phaser.GameObjects.Graphics; lines: Line[] } {
  const lines: Line[] = [];
  let style = { width: 0, color: 0 };
  const gfx = {
    lineStyle: (width: number, color: number): unknown => { style = { width, color }; return gfx; },
    lineBetween: (x0: number, _y0: number, x1: number): unknown => { lines.push({ ...style, x0, x1 }); return gfx; },
  };
  return { gfx: gfx as unknown as Phaser.GameObjects.Graphics, lines };
}

const FLAGS: HudFlags = { highContrast: false, reduceMotion: false, showNumbers: true, frameMs: 16, frame: 0, arcade: true };
const hero = (hp: number, over: Partial<HudCharacter> = {}): HudCharacter => ({ id: 7, sprite: 'x', element: 'fire', hp, maxHp: 100, restCap: 100, dead: false, benched: false, ...over });
const painter = (flags: Partial<HudFlags> = {}): HudBarPainter => new HudBarPainter({ time: { now: 0 } } as Phaser.Scene, { ...FLAGS, ...flags });
const GEO: BarGeometry = slimBar(1);
const trailLines = (p: HudBarPainter, c: HudCharacter, g: BarGeometry = GEO): Line[] => {
  const r = recorder();
  p.drawTrail(r.gfx, g, c);
  return r.lines.filter((l) => l.color === TRAIL_COLOR);
};

describe('HudBarPainter.drawTrail (life-bar ghost segment)', () => {
  it('draws nothing before a hit: a plain fill has no ghost', () => {
    const p = painter();
    for (let i = 0; i < 5; i++) expect(trailLines(p, hero(100))).toEqual([]);
  });

  it('after a hit it draws a ghost from the new life up to the old life (mirrored bar: from the right end)', () => {
    const p = painter();
    trailLines(p, hero(100));
    const lines = trailLines(p, hero(60));
    expect(lines).toHaveLength(1);
    const w = GEO.maxX - GEO.minX;
    const [a, b] = [lines[0]?.x0 ?? 0, lines[0]?.x1 ?? 0];
    expect(b - a).toBeCloseTo(w * 0.4, 0);
    expect(b).toBeCloseTo(GEO.maxX - Math.ceil(w * 0.6), 0);
    // An unmirrored (team 0) bar grows the ghost rightwards from the life edge.
    const left = slimBar(0);
    const q = painter();
    trailLines(q, hero(100), left);
    const l0 = trailLines(q, hero(60), left)[0];
    expect(l0?.x0).toBeCloseTo(left.minX + Math.ceil((left.maxX - left.minX) * 0.6), 0);
  });

  it('a light chip still shows at least 3 px', () => {
    const p = painter();
    trailLines(p, hero(100, { maxHp: 571 }));
    const l = trailLines(p, hero(99, { maxHp: 571 }))[0];
    expect((l?.x1 ?? 0) - (l?.x0 ?? 0)).toBeGreaterThanOrEqual(3);
  });

  it('holds through the hold time, then drains to nothing and stays gone', () => {
    const p = painter();
    trailLines(p, hero(100));
    const held = Math.floor(TRAIL_HOLD_MS / 16) - 2;
    for (let i = 0; i < held; i++) expect(trailLines(p, hero(60)).length).toBe(1);
    // 120 more frames (the e2e waited 120) is far past the hold plus the drain of 40 life.
    for (let i = 0; i < 120; i++) trailLines(p, hero(60));
    expect(trailLines(p, hero(60))).toEqual([]);
  });

  it('a dead hero draws no ghost', () => {
    const p = painter();
    trailLines(p, hero(100));
    expect(trailLines(p, hero(0, { dead: true }))).toEqual([]);
  });

  it('a hero tagged out right after a hit keeps its trail on the bench chip bar', () => {
    const p = painter();
    trailLines(p, hero(100));
    trailLines(p, hero(50));
    expect(trailLines(p, hero(50, { benched: true }))).toHaveLength(1);
  });
});

describe('HudBarPainter.drawTrail while the pause dialog is up', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('holds the ghost for as long as the pause lasts, and drains it after Resume', () => {
    const backdrop = { hidden: true };
    vi.stubGlobal('document', { getElementById: () => backdrop });
    const p = painter();
    trailLines(p, hero(100));
    const first = trailLines(p, hero(60));
    backdrop.hidden = false;
    for (let i = 0; i < 600; i++) trailLines(p, hero(60));
    expect(trailLines(p, hero(60))).toEqual(first);
    backdrop.hidden = true;
    for (let i = 0; i < 600; i++) trailLines(p, hero(60));
    expect(trailLines(p, hero(60))).toEqual([]);
  });
});
