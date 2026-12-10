import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readMainCss } from './css-source';

import { repoRoot as root } from './helpers/repo-root';
const css = readMainCss();
const rule = /body:has\(\.mainMenuList\)\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';

describe('title screen backdrop', () => {
  it('layers a vignette, the splash plate, then key art as the fallback', () => {
    const vignette = rule.indexOf('radial-gradient');
    const splash = rule.indexOf('url(/assets/img/arena-art/splash.webp)');
    const keyart = rule.indexOf('url(/assets/img/menu/keyart-hires.webp)');
    expect(vignette).toBeGreaterThanOrEqual(0);
    expect(splash).toBeGreaterThan(vignette);
    expect(keyart).toBeGreaterThan(splash);
  });

  it('points at files that exist', () => {
    expect(existsSync(resolve(root, 'public/assets/img/arena-art/splash.webp'))).toBe(true);
    expect(existsSync(resolve(root, 'public/assets/img/menu/keyart-hires.webp'))).toBe(true);
  });
});
