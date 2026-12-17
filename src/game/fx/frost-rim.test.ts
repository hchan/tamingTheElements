import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { frostRimOn, setFrostRim } from './frost-rim';

function fake(type = 2) {
  const glow = { active: true };
  const addGlow = vi.fn(() => glow);
  const img = { enableFilters: vi.fn(), filters: { internal: { addGlow } } };
  const scene = { game: { renderer: { type } } };
  return { glow, addGlow, img, go: img as unknown as Phaser.GameObjects.Image, sc: scene as unknown as Phaser.Scene };
}

describe('frost rim', () => {
  it('is on for iced and locked only', () => {
    expect(frostRimOn('iced')).toBe(true);
    expect(frostRimOn('locked')).toBe(true);
    for (const k of ['none', 'downed', 'stunned', undefined]) expect(frostRimOn(k)).toBe(false);
  });

  it('creates the glow once, toggles it, and leaves it inactive at rest', () => {
    const f = fake();
    setFrostRim(f.sc, f.go, false);
    expect(f.addGlow).not.toHaveBeenCalled();
    setFrostRim(f.sc, f.go, true);
    setFrostRim(f.sc, f.go, true);
    expect(f.addGlow).toHaveBeenCalledOnce();
    expect(f.img.enableFilters).toHaveBeenCalledOnce();
    expect(f.addGlow).toHaveBeenCalledWith(expect.any(Number), 0, expect.any(Number), 1);
    expect(f.glow.active).toBe(true);
    setFrostRim(f.sc, f.go, false);
    expect(f.glow.active).toBe(false);
    setFrostRim(f.sc, f.go, true);
    expect(f.glow.active).toBe(true);
    expect(f.addGlow).toHaveBeenCalledOnce();
  });

  it('does nothing without WebGL', () => {
    const f = fake(1);
    setFrostRim(f.sc, f.go, true);
    expect(f.img.enableFilters).not.toHaveBeenCalled();
  });

  it('survives a throwing filter list', () => {
    const f = fake();
    f.img.enableFilters.mockImplementation(() => {
      throw new Error('x');
    });
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    try {
      expect(() => {
        setFrostRim(f.sc, f.go, true);
      }).not.toThrow();
      expect(f.img.enableFilters).toHaveBeenCalledOnce();
      expect(f.addGlow).not.toHaveBeenCalled();
      expect(debug).toHaveBeenCalledWith('frost rim unavailable', expect.any(Error));
    } finally {
      debug.mockRestore();
    }
  });
});
