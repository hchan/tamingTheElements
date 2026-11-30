import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { relinkIdeas } from '../../tools/ci/idea-relink';

function setup(): string {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const root = mkdtempSync(join(process.cwd(), '.scratch', 'relink-'));
  for (const d of ['brainstorm', 'in-progress', 'done', 'epics']) mkdirSync(join(root, 'ideas', d), { recursive: true });
  mkdirSync(join(root, 'tools/ci'), { recursive: true });
  return root;
}

describe('relinkIdeas', () => {
  it('rewrites epic links and known-red paths after an idea moves', () => {
    const root = setup();
    writeFileSync(join(root, 'ideas/done/x.md'), 'x');
    writeFileSync(join(root, 'ideas/epics/e.md'), 'see [x](../brainstorm/x.md#top) and [y](../brainstorm/gone.md)');
    writeFileSync(join(root, 'tools/ci/known-red.json'), '{"entries":[{"idea": "ideas/in-progress/x.md"}]}');
    const r = relinkIdeas(root);
    expect(readFileSync(join(root, 'ideas/epics/e.md'), 'utf8')).toContain('[x](../done/x.md#top)');
    expect(readFileSync(join(root, 'tools/ci/known-red.json'), 'utf8')).toContain('"ideas/done/x.md"');
    expect(r.dangling).toEqual(['ideas/epics/e.md: ../brainstorm/gone.md']);
    expect(relinkIdeas(root, false).fixed).toEqual([]);
  });
  it('the real repo has no idea links that point at nothing (stale folders are fixed by tools/ci/idea-relink.ts)', () => {
    expect(relinkIdeas(process.cwd(), false).dangling).toEqual([]);
  });
});
