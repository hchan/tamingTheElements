import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PIN_TESTS } from '../../tools/ci/gate-fast';
import { mergedPathsNoRenames, repoTestSelection, repoTestsStep } from '../../tools/ci/merge-queue-repo-guard';

describe('merge:queue runs only the repo tests affected by the merged diff (coordinator-efficiency-1220c item 1)', () => {
  it('a tools/ci diff selects a file list: the pin tests plus the tests that mention a changed path', () => {
    const sel = repoTestSelection(['tools/ci/gate.ts'], () => ['tests/repo/x.test.ts']);
    expect(sel).toBeDefined();
    expect(sel).toContain('tests/repo/x.test.ts');
    for (const p of PIN_TESTS) expect(sel).toContain(p);
    const step = repoTestsStep('o.json', sel);
    expect(step).toContain('--passWithNoTests');
    expect(step.slice(step.indexOf('--outputFile=o.json') + 1)).toEqual(sel);
  });
  it('falls back to the whole project for selector, vitest config, package.json and lockfile changes, or a failing selection', () => {
    for (const p of ['tools/ci/gate-fast.ts', 'tools/ci/merge-queue-repo-tests.ts', 'tools/ci/merge-queue-repo-guard.ts', 'vitest.config.ts', 'package.json', 'pnpm-lock.yaml'])
      expect(repoTestSelection([p], () => [])).toBeUndefined();
    expect(repoTestSelection(['docs/a.md'], () => { throw new Error('boom'); })).toBeUndefined();
    expect(repoTestsStep('o.json')).toEqual(['pnpm', 'exec', 'vitest', 'run', '--project', 'repo', '--reporter=json', '--outputFile=o.json']);
  });
  it('directory-walking tests: docs, ideas, .claude, tests/sim, tests/lint, helpers, setup and tsconfig changes run the whole project; a changed repo test selects itself', () => {
    for (const p of ['docs/ARCHITECTURE.md', 'ideas/brainstorm/x.md', '.claude/rules/a.md', 'tests/sim/a.test.ts', 'tests/lint/a.test.ts', 'tests/repo/helpers/h.ts', 'tests/setup/s.ts', 'tsconfig.json'])
      expect(repoTestSelection([p], () => [])).toBeUndefined();
    expect(repoTestSelection(['tools/ci/foo-new.ts'], () => [])).toBeDefined();
    expect(repoTestSelection(['src/game/a.ts'], () => [])).toBeDefined();
    expect(repoTestSelection(['tests/repo/a.test.ts'], (c) => [...c])).toContain('tests/repo/a.test.ts');
  });
  it('a rename lists the old path too (--no-renames) and a renamed docs file falls back to the whole project', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const dir = mkdtempSync(resolve('.scratch', 'mq-ren-'));
    const git = (...a: string[]): string => execFileSync('git', a, { cwd: dir, encoding: 'utf8', timeout: 30_000 });
    git('init', '-q');
    git('config', 'user.email', 'a@b.c');
    git('config', 'user.name', 'n');
    mkdirSync(join(dir, 'docs'));
    writeFileSync(join(dir, 'docs', 'a.md'), 'some text that is long enough to count as a rename\n'.repeat(5));
    git('add', '-A');
    git('commit', '-qm', 'a');
    const pre = git('rev-parse', 'HEAD').trim();
    git('mv', 'docs/a.md', 'docs/b.md');
    git('commit', '-qam', 'b');
    const paths = mergedPathsNoRenames(dir, pre, 'HEAD') ?? [];
    expect(paths.sort()).toEqual(['docs/a.md', 'docs/b.md']);
    expect(repoTestSelection(paths, () => [])).toBeUndefined();
  });
  it('merge-queue.ts passes the selection to the guard', () => {
    expect(readFileSync('tools/ci/merge-queue.ts', 'utf8')).toMatch(/repoTestsGuard\([^\n]*repoTestSelection\(mergedPathsNoRenames\(process/);
  });
});
