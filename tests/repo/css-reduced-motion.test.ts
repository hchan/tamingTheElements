import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readCssNoComments } from './css-source';
import { repoRoot } from './helpers/repo-root';

/**
 * The saved "Reduce motion" choice wins both ways. main.ts puts the effective choice (saved, else the system's) on
 * `<html data-reduce-motion>`, and one rule in main/01-base.css stops all motion from it, so a stylesheet must not ask
 * the system itself: a `prefers-reduced-motion` query ignores a saved "off".
 */
const DIRS = ['src/ui/styles', 'public/assets/css'];

/** file -> system queries it still holds. Shrink only. */
const LEFT: Readonly<Record<string, number>> = {
  'src/ui/styles/vs-montage.css': 1, // match-end step fades; tests/repo/vs-montage-css.test.ts pins the query
  'src/ui/styles/online-chat.css': 1, // 0.12 s button colour fade
  'src/ui/styles/team-stack.css': 1, // 0.15 s row colour fade
  'src/ui/styles/main/10-help-first-run.css': 1, // fade on the first-run hint
};

export function motionQueries(css: string): number {
  return css.match(/@media[^{]*prefers-reduced-motion/g)?.length ?? 0;
}

const files = DIRS.flatMap((d) =>
  readdirSync(resolve(repoRoot, d), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.css'))
    .map((f) => `${d}/${f}`),
);

describe('motion follows the saved Reduce motion choice', () => {
  it('scans the partials, the main.css parts and the run-time sheets', () => {
    expect(files).toContain('src/ui/styles/menu-motion.css');
    expect(files).toContain('src/ui/styles/main/01-base.css');
    expect(files).toContain('public/assets/css/menu-showcase.css');
  });

  it('no stylesheet asks the system about motion beyond the ones listed', () => {
    const found = Object.fromEntries(files.map((f) => [f, motionQueries(readCssNoComments(f))] as const).filter(([, n]) => n > 0));
    expect(found).toEqual(LEFT);
  });

  it('the one shared rule stops all animation and transitions from the root attribute', () => {
    expect(readCssNoComments('src/ui/styles/main/01-base.css')).toMatch(
      /html\[data-reduce-motion='true'\] \*,\s*html\[data-reduce-motion='true'\] \*::before,\s*html\[data-reduce-motion='true'\] \*::after \{\s*animation: none !important;\s*transition: none !important;/,
    );
  });

  it('detector fires on bad input', () => {
    expect(motionQueries('@media (prefers-reduced-motion: no-preference) { .a { animation: spin 1s; } }')).toBe(1);
    expect(motionQueries('@media (max-width: 9px) and (prefers-reduced-motion: reduce) {}')).toBe(1);
    expect(motionQueries('.a { animation: spin 1s; }')).toBe(0);
  });
});
