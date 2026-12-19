import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

const DOC = join(ROOT, 'docs/design/archon-board.md');
const doc = readFileSync(DOC, 'utf8');

describe('docs/design/archon-board.md status', () => {
  it('does not claim "no code" while the board model exists', () => {
    expect(existsSync(join(ROOT, 'src/core/board/board.ts'))).toBe(true);
    const status = doc.split('\n').find((l) => l.startsWith('Status:')) ?? '';
    expect(status).not.toMatch(/no code/i);
  });

  // A built row links ideas/done, or ideas/in-progress only while that idea file still has other OPEN slices (the done-ideas triage keeps such ideas in progress).
  it('every built slice row links existing ideas/done files (in-progress only with other OPEN slices)', () => {
    const rows = doc.split('\n').filter((l) => /^\| [A-Z] \|/.test(l));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const status = (row.split('|').filter((c) => c.trim() !== '').pop() ?? '').trim();
      if (!status.startsWith('built')) continue;
      const links = [...status.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1] ?? '');
      expect(links.length, row).toBeGreaterThan(0);
      for (const link of links) {
        const file = join(dirname(DOC), link);
        expect(existsSync(file), link).toBe(true);
        if (link.includes('ideas/in-progress/')) expect(readFileSync(file, 'utf8'), link).toMatch(/OPEN slice/);
        else expect(link, row).toContain('ideas/done/');
      }
    }
  });
});
