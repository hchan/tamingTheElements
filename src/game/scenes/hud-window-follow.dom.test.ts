// @vitest-environment happy-dom
// The Hud frame re-sizes its words for the window and hands the health words to the foe tray (hud-text-after-resize-1229).
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Phaser = { Scene, Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } }, Math: {}, Events: {}, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {}, Display: {} };
  return { default: Phaser, ...Phaser };
});

import { Hud } from './Hud';

/** A part whose every method does nothing. */
const quiet = (own: Record<string, unknown> = {}): unknown => new Proxy(own, { get: (t, k) => (k in t ? t[k as string] : (): void => undefined) });

describe('a slim HUD frame', () => {
  it('follows the window size before the life lines are fitted, and keeps the foe tray under them', () => {
    const hud = new Hud() as unknown as Record<string, unknown>;
    const order: string[] = [];
    const labels = [{ setText: () => ({ setAlpha: () => undefined }) }, { setText: () => ({ setAlpha: () => undefined }) }];
    const draw = vi.fn();
    hud.view = { tick: 1, arcade: () => undefined, forEachCharacter: () => undefined, forEachStatus: () => undefined };
    hud.gfx = quiet();
    hud.arcade = { meters: [{ full: 0 }, { full: 0 }], combos: [], foe: [], assist: [] };
    hud.lifeRow = quiet({ labels, followWindow: () => { order.push('size'); }, matchLifeFormat: () => { order.push('life'); } });
    hud.foeTray = quiet({ draw });
    for (const k of ['portraitView', 'statusChips', 'numbers', 'combo', 'assistIndicator', 'magicOrbs']) hud[k] = quiet();
    hud.registry = { get: () => undefined };
    hud.scale = { width: 1280, height: 720, displaySize: { width: 640 } };
    hud.refreshPrefs = (): void => undefined;
    (hud.flags as { arcade: boolean }).arcade = true;
    (hud.update as () => void).call(hud);
    expect(order).toEqual(['size', 'life']);
    expect(draw).toHaveBeenCalledWith([], false, labels);
  });
});
