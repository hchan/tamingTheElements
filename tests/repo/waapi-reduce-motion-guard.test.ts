import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOTION = /\.animate\(|behavior:\s*'smooth'/;
const HONOURS = /reduceMotion|reduced/;

/** path -> why it may animate without mentioning reduce-motion itself. */
const ALLOW: Record<string, string> = {
  'src/game/fx/ko-collapse-particles.ts': 'only called from ko-collapse.ts after its `if (reduced) return`',
};

describe('WAAPI / smooth-scroll reduce-motion guard', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => join('src', f));
  const animating = files.filter((f) => MOTION.test(readFileSync(f, 'utf8')));

  it('the scan finds at least 5 animating files', () => {
    expect(animating.length).toBeGreaterThanOrEqual(5);
  });

  it('every file using .animate( or smooth scroll mentions reduceMotion/reduced, or is allowlisted', () => {
    const bad = animating.filter((f) => !(f in ALLOW) && !HONOURS.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });

  it.each(Object.keys(ALLOW))('allowlist entry %s still contains .animate(', (f) => {
    expect(readFileSync(f, 'utf8')).toContain('.animate(');
  });
});
