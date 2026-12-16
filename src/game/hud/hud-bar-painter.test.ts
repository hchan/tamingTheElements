import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { HudBarPainter } from './hud-bar-painter';
import type { BarGeometry, HudCharacter } from './bars';
import type { HudFlags } from './hud-ctx';

/** A Graphics stub: every method records its name and arguments and chains. */
function recorder(): { gfx: Phaser.GameObjects.Graphics; calls: string[] } {
  const calls: string[] = [];
  const gfx: unknown = new Proxy({}, {
    get: (_t, name: string) => (...a: unknown[]) => {
      calls.push(`${name}(${a.join(',')})`);
      return gfx;
    },
  });
  return { gfx: gfx as Phaser.GameObjects.Graphics, calls };
}

const GEO: BarGeometry = { minX: 10, maxX: 210, y: 20, lineMax: 12, line: 8 };
const LOW: HudCharacter = { id: 1, sprite: 'x', element: 'fire', hp: 10, maxHp: 100, restCap: 100, dead: false, benched: false };

function paint(flags: Partial<HudFlags>, now: number, op: 'rim' | 'bar'): string[] {
  const f: HudFlags = { highContrast: false, reduceMotion: false, showNumbers: true, frameMs: 20, frame: 0, arcade: true, ...flags };
  const painter = new HudBarPainter({ time: { now } } as Phaser.Scene, f);
  const { gfx, calls } = recorder();
  if (op === 'rim') painter.drawSuperRim(gfx, GEO);
  else painter.drawBar(gfx, GEO, LOW, true);
  return calls;
}

const TIMES = [0, 175, 350, 600, 1234];

describe('HudBarPainter reduced motion', () => {
  for (const arcade of [true, false]) {
    const name = arcade ? 'slim' : 'plate';
    it(`low-hp bar (${name}) draws identically at any clock time when reduced`, () => {
      const base = paint({ reduceMotion: true, arcade }, 0, 'bar');
      for (const t of TIMES) expect(paint({ reduceMotion: true, arcade }, t, 'bar')).toEqual(base);
    });
    it(`low-hp bar (${name}) pulses with the clock when not reduced`, () => {
      const seen = new Set(TIMES.map((t) => paint({ reduceMotion: false, arcade }, t, 'bar').join('|')));
      expect(seen.size).toBeGreaterThan(1);
    });
  }

  it('full-super rim draws identically at any clock time when reduced', () => {
    const base = paint({ reduceMotion: true }, 0, 'rim');
    expect(base.length).toBeGreaterThan(0);
    for (const t of TIMES) expect(paint({ reduceMotion: true }, t, 'rim')).toEqual(base);
  });

  it('full-super rim breathes with the clock when not reduced', () => {
    const seen = new Set(TIMES.map((t) => paint({ reduceMotion: false }, t, 'rim').join('|')));
    expect(seen.size).toBeGreaterThan(1);
  });
});
