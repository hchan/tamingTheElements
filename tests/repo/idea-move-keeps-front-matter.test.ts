import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { planMove, withStatus } from '../../tools/ci/idea-move';
import { gitInit } from './helpers/git-fixture';

import { repoRoot as root } from './helpers/repo-root';
const status = (t: string): string => /^status: (\S+)$/m.exec(t)?.[1] ?? '';

describe('idea:move keeps front matter valid for ideas-queue.test.ts', () => {
  it('adds a minimal front matter block when the file has none', () => {
    const out = planMove({ 'brainstorm/a.md': '# A\n\nbody\n' }, 'a', 'done').files['done/a.md'] ?? '';
    expect(out).toMatch(/^---\nstatus: done\nadded: \d{4}-\d{2}-\d{2}\nsim: no\nsize: S\npriority: low\n---\n/);
    expect(out).toContain('# A');
  });
  it('rewrites status: idea to the folder status', () => {
    const t = '---\nstatus: idea\nadded: 2026-01-01\n---\n# A\n';
    expect(status(planMove({ 'brainstorm/a.md': t }, 'a', 'done').files['done/a.md'] ?? '')).toBe('done');
    expect(status(planMove({ 'done/a.md': t }, 'a', 'brainstorm').files['brainstorm/a.md'] ?? '')).toBe('idea');
    expect(status(planMove({ 'brainstorm/a.md': t }, 'a', 'in-progress').files['in-progress/a.md'] ?? '')).toBe('in-progress');
  });
  it('inserts status when the front matter lacks one', () => {
    expect(withStatus('---\nadded: 2026-01-01\n---\nx', 'done', '2026-12-07')).toMatch(/^---\nstatus: done\nadded: 2026-01-01\n---/);
  });
  it('empty front matter keeps the status inside the block', () => {
    expect(withStatus('---\n\n---\nx', 'done', '2026-12-08')).toMatch(/^---\nstatus: done\n/);
  });
  it('no front matter also gets priority: low', () => {
    expect(withStatus('# A\n', 'done', '2026-12-08')).toMatch(/^---\nstatus: done\nadded: 2026-12-08\nsim: no\nsize: S\npriority: low\n---/);
  });
  it('CLI on a temp ideas dir leaves status matching the folder', () => {
    const tmp = join(root, '.scratch', 'idea-move-fm-test');
    rmSync(tmp, { recursive: true, force: true });
    mkdirSync(join(tmp, 'ideas', 'brainstorm'), { recursive: true });
    mkdirSync(join(tmp, 'ideas', 'done'), { recursive: true });
    writeFileSync(join(tmp, 'ideas', 'brainstorm', 'x.md'), '# X\n');
    gitInit(tmp);
    execFileSync('git', ['add', '.'], { cwd: tmp, timeout: 60_000 });
    execFileSync(join(root, 'node_modules/.bin/tsx'), [join(root, 'tools/ci/idea-move.ts'), 'x', 'done'], { cwd: tmp, timeout: 60_000 });
    expect(status(readFileSync(join(tmp, 'ideas', 'done', 'x.md'), 'utf8'))).toBe('done');
    rmSync(tmp, { recursive: true, force: true });
  });
});
