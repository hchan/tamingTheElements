import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as ROOT } from './helpers/repo-root';

/** Non-test src files that use target _blank. */
function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|html)$/.test(e.name) && !/\.(test|spec)\./.test(e.name)) out.push(p);
  }
  return out;
}

/** Returns true when text mentions _blank without noopener. */
function blankWithoutNoopener(text: string): boolean {
  return text.includes('_blank') && !text.includes('noopener');
}

describe('target _blank needs rel noopener', () => {
  it('every src file using _blank also sets noopener', () => {
    const files = walk(join(ROOT, 'src'));
    expect(files.length, 'walk of src found no files').toBeGreaterThan(0);
    const bad = files
      .filter((f) => blankWithoutNoopener(readFileSync(f, 'utf8')))
      .map((f) => relative(ROOT, f));
    expect(bad).toEqual([]);
  });

  it('flags a sample without noopener and accepts one with it', () => {
    expect(blankWithoutNoopener(`a.target = '_blank';`)).toBe(true);
    expect(blankWithoutNoopener(`a.target = '_blank'; a.rel = 'noopener noreferrer';`)).toBe(false);
  });
});
