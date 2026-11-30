import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import type { HudCharacter } from './bars';
import { fitLifeLabel } from './life-label-fit';

const hero = { id: 0, sprite: 'sindarosa', element: 'fire', hp: 220, maxHp: 220, restCap: 0, dead: false, benched: false } as HudCharacter;

/** A text whose width is 0.5 px per letter per font px, positioned at x. */
function fakeText(x: number, size: number): Phaser.GameObjects.Text {
  const data: Record<string, unknown> = {};
  const o = {
    x, text: '', size,
    style: { fontSize: `${String(size)}px` },
    get width() { return o.text.length * o.size * 0.5; },
    getData: (k: string) => data[k],
    setData: (k: string, v: unknown) => { data[k] = v; return o; },
    setText: (s: string) => { o.text = s; return o; },
    setFontSize: (n: number) => { o.size = n; return o; },
  };
  return o as unknown as Phaser.GameObjects.Text;
}

describe('fitLifeLabel', () => {
  it('keeps the whole name at full size when there is room', () => {
    const label = fakeText(0, 20);
    const m = fakeText(1000, 12);
    m.setText('SUPER 0%');
    expect(fitLifeLabel(label, m, 0, 'Sindarosa', hero, false, 1)).toBe(true);
    expect(label.text).toContain('SINDAROSA');
    expect((label as unknown as { size: number }).size).toBe(20);
  });

  it('shrinks and then cuts the name when the meter text is close', () => {
    const label = fakeText(0, 20);
    const m = fakeText(150, 12);
    m.setText('0%');
    const ok = fitLifeLabel(label, m, 0, 'Sindarosa', hero, false, 1);
    expect(ok).toBe(true);
    expect(label.x + label.width + 6).toBeLessThanOrEqual(m.x - m.width);
    expect((label as unknown as { size: number }).size).toBeLessThan(20);
  });

  it('reports false when nothing fits', () => {
    const label = fakeText(0, 20);
    const m = fakeText(5, 12);
    m.setText('0%');
    expect(fitLifeLabel(label, m, 0, 'Sindarosa', hero, false, 1)).toBe(false);
  });

  it('always fits without a meter text', () => {
    expect(fitLifeLabel(fakeText(0, 20), undefined, 1, 'Sindarosa', hero, true, 1)).toBe(true);
  });
});
