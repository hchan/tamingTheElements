import { describe, expect, it } from 'vitest';
import { cardAvoidRect, publishAvoidRect, TUTORIAL_AVOID_SLOT } from './tutorial-avoid';
import { HUD_AVOID_KEY } from '../hud/arcade-hud';

const fakeRegistry = (): { get(k: string): unknown; set(k: string, v: unknown): void; m: Map<string, unknown> } => {
  const m = new Map<string, unknown>();
  return { m, get: (k) => m.get(k), set: (k, v) => void m.set(k, v) };
};

describe('tutorial prompt avoid rect', () => {
  it('maps the card into HUD px (1280x720 canvas at 0.5 scale)', () => {
    const r = cardAvoidRect({ left: 340, top: 47, width: 280, height: 60 }, { left: 20, top: 0, width: 640, height: 360 });
    expect(r).toEqual({ x: 640, y: 94, w: 560, h: 120 });
  });
  it('publishes to its own slot, keeps the others, and clears', () => {
    const reg = fakeRegistry();
    reg.set(HUD_AVOID_KEY, [[{ x: 1, y: 1, w: 1, h: 1 }], [{ x: 2, y: 2, w: 2, h: 2 }]]);
    const rect = { x: 5, y: 6, w: 7, h: 8 };
    publishAvoidRect(reg, rect);
    const all = reg.get(HUD_AVOID_KEY) as unknown[][];
    expect(all[TUTORIAL_AVOID_SLOT]).toEqual([rect]);
    expect(all[0]).toHaveLength(1);
    expect(all[1]).toHaveLength(1);
    publishAvoidRect(reg, undefined);
    expect(all[TUTORIAL_AVOID_SLOT]).toEqual([]);
  });
  it('creates the registry list when absent and does nothing on a clear', () => {
    const reg = fakeRegistry();
    publishAvoidRect(reg, undefined);
    expect(reg.get(HUD_AVOID_KEY)).toBeUndefined();
    publishAvoidRect(reg, { x: 1, y: 2, w: 3, h: 4 });
    expect((reg.get(HUD_AVOID_KEY) as unknown[][])[2]).toEqual([{ x: 1, y: 2, w: 3, h: 4 }]);
  });
});
