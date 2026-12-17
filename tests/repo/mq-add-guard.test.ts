import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { mqAddGuard } from '../../tools/ci/mq-add-guard';
import { repoRoot as ROOT } from './helpers/repo-root';

const SCRATCH = join(ROOT, '.scratch', 'mq-add-guard-test');
mkdirSync(SCRATCH, { recursive: true });
const dir = mkdtempSync(join(SCRATCH, 'repo-'));
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('mqAddGuard', () => {
  it('refuses in-progress and brainstorm idea files', () => {
    expect(mqAddGuard(['ideas/in-progress/a.md'], false).refuse).toContain('ideas/in-progress/a.md');
    expect(mqAddGuard(['ideas/brainstorm/b.md'], false).refuse).not.toBeNull();
    expect(mqAddGuard(['ideas/done/a.md'], false).refuse).toBeNull();
  });
  it('needs a gate only for non-test, non-ideas, non-docs files', () => {
    const v = mqAddGuard(['tools/ci/x.ts', 'tests/repo/x.test.ts', 'docs/REPO-MAP.md', 'ideas/done/a.md'], true);
    expect(v).toEqual({ refuse: null, needsGate: true, nonTestFiles: ['tools/ci/x.ts'], linkNodeModules: true });
    expect(mqAddGuard(['tests/repo/x.test.ts'], false).needsGate).toBe(false);
  });
  it('CLI refuses a fixture branch with an in-progress idea', () => {
    const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', timeout: 60_000 });
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 'a@b.invalid');
    git('config', 'user.name', 'x');
    writeFileSync(join(dir, 'k'), 'x');
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    git('checkout', '-q', '-b', 'topic');
    mkdirSync(join(dir, 'ideas', 'in-progress'), { recursive: true });
    writeFileSync(join(dir, 'ideas', 'in-progress', 'a.md'), 'x');
    git('add', '-A');
    git('commit', '-q', '-m', 'idea');
    const r = spawnSync(join(ROOT, 'node_modules', '.bin', 'tsx'), [join(ROOT, 'tools', 'ci', 'mq-add-guard.ts'), 'topic'], { cwd: dir, encoding: 'utf8', timeout: 120_000 });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('REFUSE');
  });
});
