import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';

const MOTION = /\.animate\(|behavior:\s*'smooth'/;
const HONOURS = /reduceMotion|reduced/;

/** path -> why it may animate without mentioning reduce-motion itself. */
const ALLOW: Record<string, string> = {
  'src/game/fx/ko-collapse-particles.ts': 'only called from ko-collapse.ts after its `if (reduced) return`',
};

describe('WAAPI / smooth-scroll reduce-motion guard', () => {
  const files = readdirSync(join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => join('src', f));
  it('the scan covers the whole src tree', () => {
    expect(files.length).toBeGreaterThan(50);
  });

  const animating = files.filter((f) => MOTION.test(readFileSync(join(repoRoot, f), 'utf8')));

  it('the scan finds at least 5 animating files', () => {
    expect(animating.length).toBeGreaterThanOrEqual(5);
  });

  it('every file using .animate( or smooth scroll mentions reduceMotion/reduced, or is allowlisted', () => {
    const bad = animating.filter((f) => !(f in ALLOW) && !HONOURS.test(readFileSync(join(repoRoot, f), 'utf8')));
    expect(bad).toEqual([]);
  });

  it.each(Object.keys(ALLOW))('allowlist entry %s still contains .animate(', (f) => {
    expect(readFileSync(join(repoRoot, f), 'utf8')).toContain('.animate(');
  });
});
