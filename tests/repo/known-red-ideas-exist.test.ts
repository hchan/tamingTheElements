import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Entry {
  file: string;
  titleIncludes: string;
  idea: string;
  status: string;
  note?: string;
}

const entries = (JSON.parse(readFileSync('tools/ci/known-red.json', 'utf8')) as { entries: Entry[] }).entries;

describe('tools/ci/known-red.json idea links', () => {
  it.each(entries.map((e) => [e.file + ' :: ' + e.titleIncludes, e] as const))('%s', (_n, e) => {
    expect(existsSync(e.idea), `idea file missing: ${e.idea}`).toBe(true);
    expect(e.idea).toMatch(/^ideas\/(brainstorm|in-progress|done)\/[^/]+\.md$/);
    if (e.status === 'open') {
      expect(e.idea, `open entry must point at a live idea, not a done one (a done idea reads as a fix)`).not.toMatch(/^ideas\/done\//);
    }
  });

  it('no file and title is both fixed and open', () => {
    const byKey = new Map<string, Set<string>>();
    for (const e of entries) {
      const k = e.file + '::' + e.titleIncludes;
      byKey.set(k, (byKey.get(k) ?? new Set()).add(e.status));
    }
    for (const [k, s] of byKey) {
      expect(s.has('fixed') && s.has('open'), `${k} is both fixed and open`).toBe(false);
    }
  });
});
