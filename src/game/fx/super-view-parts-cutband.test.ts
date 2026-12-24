import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { CUT_BAND_KEY } from '../hud/cut-numbers';
import { showBand } from './super-view-parts';
import { BAND_H } from './super-band';

// Moved from tests/e2e/combo-super-cutin.spec.ts: showing the super cut-in publishes its rows (centre +- the band half height plus 3 px) under CUT_BAND_KEY.
describe('showBand publishes the cut band', () => {
  it('registers top/bottom around the band centre and shows every part', () => {
    const store = new Map<string, unknown>();
    const scene = { registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => store.set(k, v) } } as unknown as Phaser.Scene;
    const shown: string[] = [];
    const part = (n: string): unknown => ({ setVisible: (v: boolean) => { if (v) shown.push(n); } });
    const parts = { name: part('name'), portrait: part('portrait'), glow: part('glow') };
    showBand(scene, parts as never, true, 300, 1);
    const half = BAND_H / 2 + 3; // k = 1: independent of bandExt
    expect(store.get(CUT_BAND_KEY)).toEqual({ top: 300 - half, bottom: 300 + half });
    expect(shown).toEqual(['name', 'portrait', 'glow']);
  });
});
