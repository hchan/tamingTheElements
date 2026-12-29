import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { slimPortrait } from '../../src/game/hud/slim-hud';

// Seen in a real 640x360 window: the full screen button covered most of the foe's portrait (fullscreen-button-covers-portrait-1229).
const css = readFileSync('src/ui/styles/main/01-base.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const base = /(?:^|\n)#fullscreenToggle \{([^}]*)\}/.exec(css)?.[1] ?? '';
const px = (name: string): number => Number(new RegExp(`(?:^|[\\s;])${name}:\\s*(?:max\\()?(\\d+)px`).exec(base)?.[1]);
const small = /@container game \(max-width: (\d+)px\) \{\s*#battle #fullscreenToggle \{\s*top: calc\(50cqh - min\(100cqw \/ 1280, 100cqh \/ 720\) \* (\d+)\);/.exec(css);
/** The frame and ring drawn round the portrait, HUD px. */
const RING = 4;

describe('full screen button and the foe portrait in a fight', () => {
  it.each([[640, 360], [800, 600], [1024, 576], [1079, 607], [1080, 608], [1280, 720], [1920, 1080], [1920, 500]] as const)(
    'are clear of each other in a %i x %i window', (w, h) => {
      const k = Math.min(w / 1280, h / 720);
      const x = (hud: number): number => (w - 1280 * k) / 2 + hud * k;
      const y = (hud: number): number => (h - 720 * k) / 2 + hud * k;
      const p = slimPortrait(1);
      const portrait = { left: x(p.x - RING), right: x(p.x + p.size + RING), top: y(p.y - RING), bottom: y(p.y + p.size + RING) };
      const top = small && w <= Number(small[1]) ? h / 2 - k * Number(small[2]) : px('top');
      const button = { left: w - px('right') - px('min-width'), right: w - px('right'), top, bottom: top + px('min-height') };
      const clear = button.left >= portrait.right || button.right <= portrait.left || button.top >= portrait.bottom || button.bottom <= portrait.top;
      expect(clear, JSON.stringify({ portrait, button })).toBe(true);
      expect(button.top).toBeGreaterThanOrEqual(0);
      expect(button.bottom).toBeLessThanOrEqual(h);
    });
});
