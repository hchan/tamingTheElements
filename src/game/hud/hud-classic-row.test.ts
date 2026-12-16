import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { criticalPulse, type HudCharacter } from './bars';
import { newHudFlags } from './hud-ctx';
import { HudClassicRow } from './hud-classic-row';

class FakeText {
  text = '';
  visible = true;
  alpha = -1;
  color = '';
  x = 0;
  y = 0;
  destroyed = false;
  setOrigin = (): this => this;
  setPosition = (x: number, y: number): this => {
    this.x = x;
    this.y = y;
    return this;
  };
  setColor = (c: string): this => {
    this.color = c;
    return this;
  };
  setAlpha = (a: number): this => {
    this.alpha = a;
    return this;
  };
  setVisible = (v: boolean): this => {
    this.visible = v;
    return this;
  };
  setText = (s: string): this => {
    this.text = s;
    return this;
  };
  destroy = (): void => {
    this.destroyed = true;
  };
}

const made: FakeText[] = [];
vi.mock('./hud-ctx', async (orig) => ({
  ...(await orig<typeof import('./hud-ctx')>()),
  hudText: () => {
    const t = new FakeText();
    made.push(t);
    return t;
  },
}));

const m = (i: number): FakeText => {
  const t = made[i];
  if (!t) throw new Error(`no text ${String(i)}`);
  return t;
};

const healing: HudCharacter = { id: 1, sprite: 's', element: 'fire', hp: 10, maxHp: 100, restCap: 50, dead: false, benched: true };
const capped: HudCharacter = { ...healing, hp: 50 };
const inPlay: HudCharacter = { ...healing, benched: false };
const NOW = 100;

function setup(reduceMotion = false): HudClassicRow {
  const flags = { ...newHudFlags(), reduceMotion };
  return new HudClassicRow({ time: { now: NOW } } as unknown as Phaser.Scene, flags);
}

describe('HudClassicRow regen text', () => {
  beforeEach(() => {
    made.length = 0;
  });

  it('shows +N/s in the healing colour with a pulsing alpha', () => {
    const row = setup();
    row.drawRegenText(0, 0, healing);
    const t = m(0);
    expect(t.text).toBe('+0.5/s');
    expect(t.color).toBe('#9dffa0');
    expect(t.alpha).toBeCloseTo(criticalPulse(NOW, false) * 0.4 + 0.6);
    expect(t.alpha).toBeLessThan(1);
    expect(t.visible).toBe(true);
  });

  it('reduce motion keeps the healing alpha at 1', () => {
    const row = setup(true);
    row.drawRegenText(0, 0, healing);
    expect(m(0).alpha).toBe(1);
    expect(m(0).color).toBe('#9dffa0');
  });

  it('capped bench shows rested in the rested colour at alpha 1', () => {
    const row = setup();
    row.drawRegenText(1, 2, capped);
    expect(m(0).text).toBe('rested');
    expect(m(0).color).toBe('#c8d0e0');
    expect(m(0).alpha).toBe(1);
  });

  it('an empty label creates nothing, and hides an existing slot', () => {
    const row = setup();
    row.drawRegenText(0, 0, inPlay);
    expect(made).toHaveLength(0);
    row.drawRegenText(0, 0, healing);
    row.drawRegenText(0, 0, inPlay);
    expect(made).toHaveLength(1);
    expect(m(0).visible).toBe(false);
  });

  it('reuses the pooled text per slot and shows it again', () => {
    const row = setup();
    row.drawRegenText(0, 1, healing);
    row.drawRegenText(0, 1, inPlay);
    row.drawRegenText(0, 1, capped);
    expect(made).toHaveLength(1);
    expect(m(0).visible).toBe(true);
    expect(m(0).text).toBe('rested');
    row.drawRegenText(0, 2, healing);
    expect(made).toHaveLength(2);
  });

  it('hideFrom hides rows from..3 of that team only', () => {
    const row = setup();
    for (let r = 0; r < 4; r++) row.drawRegenText(0, r, healing);
    for (let r = 0; r < 4; r++) row.drawRegenText(1, r, healing);
    row.hideFrom(0, 2);
    expect(made.slice(0, 4).map((t) => t.visible)).toEqual([true, true, false, false]);
    expect(made.length).toBeGreaterThan(4);
    expect(made.slice(4).every((t) => t.visible)).toBe(true);
  });

  it('hideFrom on an empty pool does not throw', () => {
    expect(() => {
      setup().hideFrom(1, 0);
    }).not.toThrow();
  });

  it('destroy destroys every text and a later draw recreates', () => {
    const row = setup();
    row.drawRegenText(0, 0, healing);
    row.drawRegenText(1, 3, capped);
    row.destroy();
    expect(made.length).toBeGreaterThan(0);
    expect(made.every((t) => t.destroyed)).toBe(true);
    row.drawRegenText(0, 0, healing);
    expect(made).toHaveLength(3);
    expect(m(2).destroyed).toBe(false);
  });
});
