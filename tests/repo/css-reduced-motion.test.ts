import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join(__dirname, '..', '..', 'src', 'ui', 'styles');

/** Partials allowed to animate without a reduced-motion block. Shrink only. */
const ALLOWLIST: readonly string[] = [];

const MOTION = /@keyframes|(?:^|[\s;{])(?:animation|transition)(?:-[a-z]+)?\s*:/m;

export function declaresMotion(css: string): boolean {
  return MOTION.test(css.replace(/\/\*[\s\S]*?\*\//g, ''));
}

export function hasReducedMotion(css: string): boolean {
  return /@media[^{]*prefers-reduced-motion/.test(css);
}

describe('css partials with motion honour prefers-reduced-motion', () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.css'));

  it('finds the partials', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it('every animating partial has a reduced-motion block', () => {
    const missing = files.filter((f) => {
      const css = readFileSync(join(DIR, f), 'utf8');
      return declaresMotion(css) && !hasReducedMotion(css) && !ALLOWLIST.includes(f);
    });
    expect(missing).toEqual([]);
  });

  it('allowlist only names files that still need it', () => {
    for (const f of ALLOWLIST) {
      const css = readFileSync(join(DIR, f), 'utf8');
      expect(declaresMotion(css) && !hasReducedMotion(css)).toBe(true);
    }
  });

  it('detector fires on bad input', () => {
    const bad = '.a { animation: spin 1s infinite; }\n@keyframes spin { to { opacity: 0; } }';
    expect(declaresMotion(bad)).toBe(true);
    expect(hasReducedMotion(bad)).toBe(false);
    expect(declaresMotion('.a { transition: opacity .2s; }')).toBe(true);
    expect(declaresMotion('/* animation: x; */ .a { color: red; }')).toBe(false);
    expect(hasReducedMotion(bad + '@media (prefers-reduced-motion: reduce) { .a { animation: none; } }')).toBe(true);
  });
});
