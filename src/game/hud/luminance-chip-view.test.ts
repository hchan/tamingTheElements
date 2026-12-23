import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { mountLuminanceChip, type ChipText } from './luminance-chip-view';

const scene = {} as Phaser.Scene;

function fake() {
  const r = {
    made: 0,
    shown: false,
    text: '',
    destroyed: false,
    make: (): ChipText => {
      r.made++;
      return {
        setText: (s) => { r.text = s; },
        setVisible: (v) => { r.shown = v; },
        destroy: () => { r.destroyed = true; },
      };
    },
  };
  return r;
}

describe('mountLuminanceChip', () => {
  it('draws nothing with the flag off', () => {
    const f = fake();
    expect(mountLuminanceChip(scene, false, f.make)).toBeUndefined();
    expect(f.made).toBe(0);
  });
  it('draws nothing by default while LUMINANCE_SIM_ON is false', () => {
    const f = fake();
    expect(mountLuminanceChip(scene, undefined, f.make)).toBeUndefined();
  });
  it('draws the chip with the flag on', () => {
    const f = fake();
    const hook = mountLuminanceChip(scene, true, f.make);
    hook?.update(0);
    expect(f.shown).toBe(true);
    expect(f.text).toBe('Dawn: Air favoured');
    hook?.destroy();
    expect(f.destroyed).toBe(true);
  });
});
