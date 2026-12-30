/** The low-life edge grain hugs the screen's edges, also on a wide view and after the window is resized mid-fight. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { Hud } from './Hud';
import { HudChrome } from '../hud/hud-chrome';
import { hudFrame } from '../hud/arcade-hud';

describe('the low-life edge grain on wide windows', () => {
  it('reaches both edges of the view as it is now', () => {
    const xs: number[] = [];
    const at = { x: 0, sx: 1 };
    const g = {
      setDepth: () => g,
      setVisible: () => g,
      setAlpha: () => g,
      setScale: (sx: number) => { at.sx = sx; return g; },
      setPosition: (x: number) => { at.x = x; return g; },
      fillStyle: () => g,
      fillRect: (x: number) => { xs.push(x); return g; },
    };
    const hud = { chrome: new HudChrome({ add: { graphics: () => g as never } }), scale: { width: 1920, height: 1080 } };
    // 16:9, then 21:9 and the widest view (a resize mid-fight), then 16:9 again.
    for (const viewW of [1280, 1680, 1920, 1280]) {
      hud.scale.width = viewW * 1.5;
      Hud.prototype.edgeGrain.call(hud as never, 1);
      const frame = hudFrame(viewW);
      const drawn = xs.map((x) => at.x + x * at.sx);
      expect(Math.abs(Math.min(...drawn) - frame.x), `left at ${String(viewW)}`).toBeLessThan(8);
      expect(Math.abs(Math.max(...drawn) - (frame.x + frame.w)), `right at ${String(viewW)}`).toBeLessThan(8);
    }
  });
});
