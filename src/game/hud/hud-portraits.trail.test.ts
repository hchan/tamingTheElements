import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Math: { Vector2: class { constructor(public x: number, public y: number) {} } } } }));

import type { HudCharacter } from './bars';
import { newHudFlags } from './hud-ctx';
import { HudPortraits } from './hud-portraits';
import { chipBar } from './slim-hud';

// Moved from tests/e2e/ghost-bar-shot.spec.ts "bench chip keeps the ghost trail after a tag-out" (e2e-trophy-move-shots-ghost-ccdr-1223):
// every bench chip draws its life ghost on its own mini bar (the painter keeps the per-hero trail: hud-bar-painter.trail.test.ts).
const proxy: unknown = new Proxy({}, { get: () => (): unknown => proxy });

describe('HudPortraits bench chip ghost', () => {
  it('drawChip asks the bar painter for the trail on that chip bar', () => {
    const drawTrail = vi.fn();
    const scene = { add: { image: () => proxy, text: () => proxy } } as never;
    const p = new HudPortraits(scene, newHudFlags(), { drawBar: vi.fn(), drawTrail } as never, () => undefined);
    p.create();
    const c: HudCharacter = { id: 3, sprite: 'none', element: 'fire', hp: 50, maxHp: 100, restCap: 100, dead: false, benched: true };
    for (const team of [0, 1]) {
      for (const i of [0, 1]) {
        p.drawChip(proxy as never, undefined, team, i, c);
        expect(drawTrail).toHaveBeenLastCalledWith(expect.anything(), chipBar(team, i), c);
      }
    }
    expect(drawTrail).toHaveBeenCalledTimes(4);
  });
});
