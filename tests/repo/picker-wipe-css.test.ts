import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { WIPE_MAX_MS, WIPE_MS } from '../../src/game/scenes/scene-wipe';

const css = readFileSync(resolve(import.meta.dirname, '../../src/ui/styles/menu-motion.css'), 'utf8');
const mediaAt = css.indexOf('@media (prefers-reduced-motion: no-preference)');

describe('picker wipe css', () => {
  it('animates #arcadePick .heroGrid inside the no-preference media block, as long as the Arena wipe', () => {
    const m = /#arcadePick \.heroGrid\s*\{\s*animation:\s*pickerWipe\s+([\d.]+)s/.exec(css);
    expect(m, 'pickerWipe rule').not.toBeNull();
    const ms = Math.round(Number(m?.[1]) * 1000);
    expect(ms).toBe(WIPE_MS);
    expect(ms).toBeLessThanOrEqual(WIPE_MAX_MS);
    expect(css.indexOf('#arcadePick .heroGrid')).toBeGreaterThan(mediaAt);
  });
  it('uses filter only (no opacity, no clip-path)', () => {
    const k = /@keyframes pickerWipe\s*\{[\s\S]*?\n {2}\}/.exec(css)?.[0] ?? '';
    expect(k).toContain('filter');
    expect(k).not.toMatch(/opacity|clip-path/);
  });
});
