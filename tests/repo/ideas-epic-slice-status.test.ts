import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

/** Epic slice lines whose link points into ideas/done but whose status word says the slice is still open. */
function staleStatus(): string[] {
  const dir = join(root, 'ideas', 'epics');
  const bad: string[] = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
    for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
      const m = /\]\(\.\.\/done\/([^)]+)\.md\) \((in progress|open)\)/.exec(line);
      if (m?.[1]) bad.push(m[1]);
    }
  }
  return bad;
}

describe('ideas/epics slice status vs idea folder', () => {
  it('fixed slices linking into ideas/done carry no in-progress tag', () => {
    const bad = staleStatus();
    for (const slug of ['2v2-time-over-regression', 'arcade-ai-combo-chaining', 'classic-ai-personality-axis', 'arcade-balance-after-cleanse']) {
      expect(bad).not.toContain(slug);
    }
  });

  it('ratchet: stale in-progress tags on done ideas never grow (32 remain)', () => {
    expect(new Set(staleStatus()).size).toBeLessThanOrEqual(32);
  });
});
