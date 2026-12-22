import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { classedCandidates } from '../../tools/ci/pool-check';

type Claims = Parameters<typeof classedCandidates>[1];

describe('pool:check --next candidate order (classedCandidates)', () => {
  const scratch = join(process.cwd(), '.scratch', 'pool-next-priority-test');
  mkdirSync(scratch, { recursive: true });
  const dirs: string[] = [];
  afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
  const idea = (p: string, extra = ''): string => `---\nstatus: idea\npriority: ${p}\nsim: no\n${extra}---\n# t\n\nDo it.\n`;
  function repo(files: Record<string, string>): string {
    const top = mkdtempSync(join(scratch, 'r-'));
    dirs.push(top);
    for (const [rel, text] of Object.entries(files)) { mkdirSync(join(top, rel, '..'), { recursive: true }); writeFileSync(join(top, rel), text); }
    return top;
  }
  const none: Claims = new Map();

  it('lists high before medium before low, even when the medium slug sorts first', () => {
    const top = repo({
      'ideas/brainstorm/a-medium.md': idea('medium'), 'ideas/brainstorm/b-high.md': idea('high'),
      'ideas/brainstorm/c-low.md': idea('low'), 'ideas/brainstorm/d-high.md': idea('high'),
    });
    expect(classedCandidates(top, none, false).map((c) => c.slug)).toEqual(['b-high', 'd-high', 'a-medium', 'c-low']);
  });

  it('lists medium ideas when no high one is free (claimed, blocked and in-progress are excluded)', () => {
    const top = repo({
      'ideas/brainstorm/h-claimed.md': idea('high'), 'ideas/brainstorm/m-free.md': idea('medium'),
      'ideas/brainstorm/m-claimed.md': idea('medium'), 'ideas/brainstorm/m-gated.md': idea('medium', 'status: blocked\n'),
      'ideas/brainstorm/m-taken.md': idea('medium'), 'ideas/in-progress/m-taken.md': idea('medium'),
    });
    const claims = new Map([['slug:h-claimed', { slug: 'h-claimed' }], ['slug:m-claimed', { slug: 'm-claimed' }]]) as unknown as Claims;
    expect(classedCandidates(top, claims, false).map((c) => c.slug)).toEqual(['m-free']);
  });
});
