import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IDEA_TESTS, browserTestsNote, changedVsMain, finalLine, liteSteps, untrackedNote } from '../../tools/ci/builder-lite';
import { workTreeFiles } from '../../tools/ci/changed-files';
import { NOT_ADDED_SCANNERS, repoGuardTests } from '../../tools/ci/check-builder';
import { isUiGameScanTest, scanTests } from '../../tools/ci/check-pc-scan-tests';
import { ALWAYS_GUARDS } from '../../tools/ci/mq-add-guards-precheck-pure';
import { skipVerdict } from '../../tools/ci/gate-fast';
import { repoRoot as ROOT } from './helpers/repo-root';
import { scratchGit } from './scratch-git-testkit';

describe('gate:builder-lite', () => {
  it('picks the step list for a fixture diff', () => {
    const steps = liteSteps(['src/a.ts', 'tests/repo/x.test.ts', 'docs/a.md']);
    expect(steps.map((s) => s.name)).toEqual(['typecheck', 'depcruise', 'eslint', 'vitest']);
    expect(steps[2]?.args.slice(-2)).toEqual(['src/a.ts', 'tests/repo/x.test.ts']);
    expect(steps[3]?.args.slice(-1)).toEqual(['tests/repo/x.test.ts']);
  });
  it('always runs typecheck and depcruise, skips eslint/vitest with nothing to run', () => {
    expect(liteSteps(['docs/a.md']).map((s) => s.name)).toEqual(['typecheck', 'depcruise']);
  });
  it('adds idea tests when ideas/ changed', () => {
    const v = liteSteps(['ideas/done/x.md']).find((s) => s.name === 'vitest');
    expect(v?.args).toEqual(expect.arrayContaining(IDEA_TESTS));
  });
  it('leaves a changed browser test to the PC and names the command', () => {
    const browser = 'tests/browser/determinism.browser.test.ts';
    expect(liteSteps([browser]).map((s) => s.name)).not.toContain('vitest');
    expect(liteSteps([browser, 'tests/repo/x.test.ts']).find((s) => s.name === 'vitest')?.args.slice(-2)).toEqual(['run', 'tests/repo/x.test.ts']);
    expect(browserTestsNote([browser, 'src/a.ts'])).toContain(`test:browser:pc -- ${browser}`);
    expect(browserTestsNote(['tests/repo/x.test.ts'])).toBeUndefined();
  });
  it('runs the mq-add pre-queue guard set (rc 85 causes) as a repo-guards step', () => {
    const g = liteSteps(['tools/ci/x.ts'], ['tests/repo/file-size.test.ts']).find((s) => s.name === 'repo-guards');
    expect(g?.args).toEqual(expect.arrayContaining(['--project', 'repo', 'tests/repo/file-size.test.ts', ...ALWAYS_GUARDS]));
  });
  it('prints the NOT FULL GATE line and the exit-3 message names the command', () => {
    expect(finalLine(true)).toBe('NOT FULL GATE: builder-lite pass');
    expect(finalLine(false)).toBe('NOT FULL GATE: builder-lite fail');
    expect(skipVerdict().line).toContain('gate:builder-lite');
    expect(skipVerdict().code).toBe(3);
  });
});

describe('gate:builder-lite scan guards', () => {
  const guards = (changed: string[]): string[] => liteSteps(changed, []).find((s) => s.name === 'repo-guards')?.args ?? [];
  it('adds dark-flags-ledger for a src/core diff only', () => {
    expect(guards(['src/core/flags.ts'])).toContain('tests/repo/dark-flags-ledger.test.ts');
    expect(guards(['tools/ci/x.ts', 'src/game/a.ts'])).not.toContain('tests/repo/dark-flags-ledger.test.ts');
  });
});

describe('gate:builder-lite whole-tree guards', () => {
  it.each(['tools/ci/x.ts', 'src/game/a.ts', 'tests/repo/x.test.ts'])('runs every guard check:builder runs for %s', (changed) => {
    const want = repoGuardTests([changed]);
    expect(want.length).toBeGreaterThan(0);
    expect(liteSteps([changed], []).find((s) => s.name === 'repo-guards')?.args).toEqual(expect.arrayContaining(want));
  });
});

describe('check:builder and builder-lite run the scanners of src/ui and src/game', () => {
  // Name a test src/ui or src/game without judging the tree (a fixture path or a test title).
  const NOT_SCANNERS = ['agent-prompts-drift.test.ts'];

  it.each(['src/ui/screens/x.ts', 'src/game/scenes/x.ts'])('runs them for %s', (changed) => {
    const got = repoGuardTests([changed]);
    for (const t of ['ui-class-css-rule', 'hero-body-scale-one-owner', 'versus-panel-hidden-css', 'no-dead-exported-types']) expect(got, t).toContain(`tests/repo/${t}.test.ts`);
  });

  // A second, wider detector than the selector's rule, so a scanner it misses is named here.
  it('leaves out no test that lists files and names src/ui or src/game outside its imports', () => {
    const got = repoGuardTests(['src/ui/screens/x.ts']);
    const scanners = readdirSync(join(ROOT, 'tests', 'repo'))
      .filter((f) => f.endsWith('.test.ts') && !NOT_SCANNERS.includes(f) && !NOT_ADDED_SCANNERS.includes(f))
      .filter((f) => {
        const text = readFileSync(join(ROOT, 'tests', 'repo', f), 'utf8').replace(/\bfrom\s+['"][^'"]*['"]/g, '');
        return /ls-files|workTreeFiles|readdirSync|readdir\(|walk\(|globSync/.test(text) && /src\/(?:ui|game)\b/.test(text);
      });
    expect(scanners.length).toBeGreaterThan(10);
    expect(scanners.map((f) => `tests/repo/${f}`).filter((t) => !got.includes(t))).toEqual([]);
  });

  it('counts a relative path to the tree as scanning it, but not an import', () => {
    const lists = 'readdirSync(dir)';
    expect(isUiGameScanTest('a.test.ts', `${lists}; new URL('../../src/game', import.meta.url)`)).toBe(true);
    // Split so tests/repo/no-dom-imports-in-tests does not read the sample as an import of this file.
    expect(isUiGameScanTest('a.test.ts', [lists, 'import { x } from', "'../../src/game/x';"].join(' '))).toBe(false);
    expect(isUiGameScanTest('a.test.ts', `${lists}; join(root, 'src/core')`)).toBe(false);
  });

  it.each(['test-timeout-floor', 'no-low-test-timeouts'])('%s stays in the scanner list after moving to workTreeFiles', (guard) => {
    expect(scanTests(['src/a.ts'])).toContain(`tests/repo/${guard}.test.ts`);
  });
});

describe('gate:builder-lite sees files nobody has git-added', () => {
  const scratch = join(ROOT, '.scratch', 'builder-lite-test');
  let repo = '';
  const git = scratchGit(() => repo);
  const put = (path: string): void => { writeFileSync(join(repo, path), 'x\n'); };

  beforeEach(() => {
    mkdirSync(scratch, { recursive: true });
    repo = mkdtempSync(join(scratch, 'repo-'));
    git('init', '-q', '-b', 'main');
    mkdirSync(join(repo, 'tests', 'repo'), { recursive: true });
    writeFileSync(join(repo, '.gitignore'), 'ignored.ts\n');
    put('tests/repo/old.test.ts');
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    git('checkout', '-q', '-b', 'work');
    put('committed.ts');
    git('add', '-A');
    git('commit', '-q', '-m', 'work');
    put('tests/repo/new é.test.ts');
    put('ignored.ts');
  });
  afterEach(() => { rmSync(repo, { recursive: true, force: true }); });

  it('lists an untracked file as changed, not an ignored one', () => {
    const got = changedVsMain(repo);
    expect(got.untracked).toEqual(['tests/repo/new é.test.ts']);
    expect([...got.changed].sort()).toEqual(['committed.ts', 'tests/repo/new é.test.ts']);
  });

  it('gives the guards the untracked file too', () => {
    expect(workTreeFiles(['tests/repo/*.test.ts'], repo).sort()).toEqual(['tests/repo/new é.test.ts', 'tests/repo/old.test.ts']);
  });

  // These three guards judge any new tests/repo file, so they must not list tracked files only.
  it.each(['spawn-timeout-guard', 'test-timeout-floor', 'no-low-test-timeouts'])('%s lists files with workTreeFiles', (guard) => {
    expect(readFileSync(join(ROOT, 'tests', 'repo', `${guard}.test.ts`), 'utf8')).toContain('workTreeFiles([');
  });

  it('names the untracked files out loud, and says nothing without any', () => {
    expect(untrackedNote(['a.ts', 'b.ts'])).toMatch(/2 UNTRACKED[\s\S]*git add[\s\S]*a\.ts[\s\S]*b\.ts/);
    expect(untrackedNote([])).toBeUndefined();
  });
});
