import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { directTsxPath } from '../support/direct-tsx-testkit';
import { ageMinutes, briefPaths, multiCommitWarning, oldestAdded, outsideBrief, rowText, slugTag, staleAncestors, strayCommits, ideaLinkTests, listIdeaTests, TREE_GUARD_TESTS, treeGuardTests } from '../../tools/ci/mq-add-guard';

const script = resolve('tools/ci/mq-add.sh');
const fastPath = directTsxPath();

function tempRepo(prefix: string): { repo: string; git: (...a: string[]) => string } {
  mkdirSync('.scratch', { recursive: true });
  const repo = mkdtempSync(join(resolve('.scratch'), prefix));
  const git = (...a: string[]): string => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  git('config', 'commit.gpgsign', 'false');
  git('commit', '-q', '--allow-empty', '-m', 'base');
  return { repo, git };
}

function run(repo: string, args: string[], env: Record<string, string | undefined> = {}) {
  return spawnSync('/bin/sh', [script, ...args], {
    cwd: repo,
    env: { ...process.env, PATH: fastPath, TTE_MQ_DIR: repo, MQ_QUEUE_FILE: '', ...env },
    encoding: 'utf8',
    timeout: 120_000,
  });
}

describe('mq-add-guard pure helpers', () => {
  it('slugTag reads the trailing (slug)', () => {
    expect(slugTag('Add it (wp-1)')).toBe('wp-1');
    expect(slugTag('No tag here')).toBeUndefined();
  });

  it('strayCommits keeps wip-marker and same-slug commits, flags the rest', () => {
    const c = (subject: string) => ({ sha: 'a'.repeat(40), subject });
    expect(strayCommits([c('Do it (x-1)'), c('wip-marker')])).toEqual([]);
    expect(strayCommits([c('Do it (x-1)'), c('part 1 (x-1)')])).toEqual([]);
    expect(strayCommits([c('Do it (x-1)'), c('Other work (y-2)')]).map((s) => s.subject)).toEqual(['Other work (y-2)']);
    expect(strayCommits([c('untagged'), c('another')]).map((s) => s.subject)).toEqual(['another']);
    expect(strayCommits([])).toEqual([]);
    // a fix-up tip with another tag does not make the branch's earlier commits stray
    expect(strayCommits([c('Fix lint of x-1 (x-fix)'), c('Do it (x-1)')])).toEqual([]);
    expect(strayCommits([c('Fix (a-fix)'), c('Do it (a)'), c('More (a)')])).toEqual([]);
  });

  it('pins the row text format: line number, depth, oldest age', () => {
    expect(rowText('a\tx\nb\ty\nc\tz\n', 7)).toBe('row 3 of 3, oldest 7m');
    expect(rowText('a\tx\n', 0)).toBe('row 1 of 1, oldest 0m');
    expect(ageMinutes(1000, 1000 - 125)).toBe(2);
    expect(ageMinutes(1000, 2000)).toBe(0);
  });

  it('oldestAdded uses only queued branches and falls back to now', () => {
    expect(oldestAdded('a\tx\nb\ty\n', '100\ta\n200\tb\n50\tgone\n', 1000)).toBe(100);
    expect(oldestAdded('a\tx\n', '', 1000)).toBe(1000);
    expect(oldestAdded('a\tx\n', '100\ta\n300\ta\n', 1000)).toBe(300);
  });
});

describe('mq-add.sh guard wiring', () => {
  it('exits loudly non-zero and queues nothing when the tsx runner (corepack) is not on PATH', () => {
    const { repo, git } = tempRepo('mq-guard-nopath-');
    git('checkout', '-q', '-b', 'feat');
    git('commit', '-q', '--allow-empty', '-m', 'Add it (wp-1)');
    const bin = join(repo, 'bin');
    mkdirSync(bin);
    for (const t of ['git', 'dirname', 'wc', 'tr', 'cut', 'grep', 'awk', 'cat']) {
      for (const d of ['/usr/bin', '/bin']) if (existsSync(join(d, t))) { symlinkSync(join(d, t), join(bin, t)); break; }
    }
    const r = run(repo, ['feat'], { PATH: bin });
    expect(r.status).toBe(70);
    expect(r.stderr).toContain('corepack not found on PATH');
    expect(r.stderr).toContain('NOT queued');
    expect(existsSync(join(repo, 'mq.queue'))).toBe(false);
  });

  it('refuses a branch carrying a stray commit and queues nothing', () => {
    const { repo, git } = tempRepo('mq-guard-stray-');
    git('commit', '-q', '--allow-empty', '-m', 'Somebody else work (other-9)');
    git('checkout', '-q', '-b', 'feat');
    git('commit', '-q', '--allow-empty', '-m', 'Add it (wp-2)');
    git('checkout', '-q', 'main');
    git('reset', '-q', '--hard', 'main~1'); // main dropped the commit the branch was cut on
    git('checkout', '-q', 'feat');
    const r = run(repo, ['feat']);
    expect(r.status).toBe(79);
    expect(r.stderr).toContain('REFUSED feat');
    expect(r.stderr).toContain('Somebody else work (other-9)');
    expect(r.stdout).toBe('');
    expect(existsSync(join(repo, 'mq.queue'))).toBe(false);
  });

  it('does not refuse the branch\'s own later commits that carry a different WP id', () => {
    const { repo, git } = tempRepo('mq-guard-own-');
    git('checkout', '-q', '-b', 'feat');
    git('commit', '-q', '--allow-empty', '-m', 'Earlier own work (wp-a)');
    git('commit', '-q', '--allow-empty', '-m', 'Add it (wp-b)');
    const r = run(repo, ['feat']);
    expect(r.status).toBe(0);
    expect(r.stderr).not.toContain('stray');
  });

  it('passes a clean branch (wip-marker plus tip) and pins the output format', () => {
    const { repo, git } = tempRepo('mq-guard-clean-');
    git('checkout', '-q', '-b', 'feat');
    git('commit', '-q', '--allow-empty', '-m', 'wip-marker');
    git('commit', '-q', '--allow-empty', '-m', 'Add it (wp-3)');
    writeFileSync(join(repo, 'mq.queue'), 'older\tMerge older\n');
    const r = run(repo, ['feat'], { PATH: process.env['PATH'] }); // the real corepack launch, end to end
    expect(r.status).toBe(0);
    expect(r.stdout.split('\n')[0]).toBe('mq-add: queued feat (row 2 of 2, oldest 0m, subject: Merge Add it (wp-3))');
    expect(readFileSync(join(repo, 'mq.queue'), 'utf8')).toBe('older\tMerge older\nfeat\tMerge Add it (wp-3)\n');
  });

  it('MQ_ADD_ALLOW_STRAY=1 lets a stray-commit branch through', () => {
    const { repo, git } = tempRepo('mq-guard-allow-');
    git('commit', '-q', '--allow-empty', '-m', 'Somebody else work (other-9)');
    git('checkout', '-q', '-b', 'feat');
    git('commit', '-q', '--allow-empty', '-m', 'Add it (wp-2)');
    git('checkout', '-q', 'main');
    git('reset', '-q', '--hard', 'main~1');
    git('checkout', '-q', 'feat');
    expect(run(repo, ['feat'], { MQ_ADD_ALLOW_STRAY: '1' }).status).toBe(0);
  });
});

describe('mq-add stale ancestor refusal', () => {
  it('staleAncestors flags a deny-listed sha with another slug, not the tip own work', () => {
    const c = (sha: string, subject: string) => ({ sha, subject });
    const deny = '# bad\nb27579e66  # mutation audit\n';
    const bad = c('b27579e66cb522f93f72a7f68f8f395352fc20d4', 'Mutation-audit ranking (mut-1)');
    expect(staleAncestors([c('1'.repeat(40), 'Add it (wp-1)'), bad], deny)).toEqual([bad]);
    expect(staleAncestors([c('1'.repeat(40), 'Add it (mut-1)'), bad], deny)).toEqual([]);
    expect(staleAncestors([c('1'.repeat(40), 'Add it (wp-1)')], deny)).toEqual([]);
  });

  it('mq-add.sh refuses a deny-listed ancestor with the rebuild advice, and ALLOW_STRAY skips it', () => {
    const { repo, git } = tempRepo('mq-guard-stale-');
    git('checkout', '-q', '-b', 'feat');
    git('commit', '-q', '--allow-empty', '-m', 'Mutation-audit ranking (mut-1)');
    const sha = git('rev-parse', 'HEAD').trim();
    git('commit', '-q', '--allow-empty', '-m', 'Add it (wp-5)');
    const denyFile = join(repo, 'deny.txt');
    writeFileSync(denyFile, `${sha.slice(0, 9)}\n`);
    const r = run(repo, ['feat'], { MQ_STALE_ANCESTORS_FILE: denyFile });
    expect(r.status).toBe(79);
    expect(r.stderr).toContain('git log --no-merges main..feat');
    expect(r.stderr).toContain('cherry-picking');
    expect(existsSync(join(repo, 'mq.queue'))).toBe(false);
    expect(run(repo, ['feat'], { MQ_STALE_ANCESTORS_FILE: denyFile, MQ_ADD_ALLOW_STRAY: '1' }).status).toBe(0);
  });
});

describe('mq-add own checks', () => {
  it('multiCommitWarning warns only on commits foreign to the WP, not on one, wip-marker or same-WP commits', () => {
    const c = (subject: string) => ({ sha: 'b'.repeat(40), subject });
    expect(multiCommitWarning('f', [c('Do it (x-1)')])).toBeUndefined();
    expect(multiCommitWarning('f', [c('Do it (x-1)'), c('wip-marker')])).toBeUndefined();
    expect(multiCommitWarning('f', [c('Do it (x-1)'), c('more (x-1)')])).toBeUndefined();
    expect(multiCommitWarning('f', [c('Do it (x-1)'), c('other (y-2)')])).toContain('1 commit(s) that do not belong to x-1');
    expect(multiCommitWarning('f', [c('untagged'), c('another')])).toContain('another');
  });

  it('briefPaths and outsideBrief flag files outside the idea Files section', () => {
    const idea = '# t\n\n## Files\ntools/ci/mq-add.ts (or the guard), tests/repo.\n\n## Other\nfoo/bar.ts\n';
    expect(briefPaths(idea)).toEqual(['tools/ci/mq-add.ts', 'tests/repo']);
    expect(outsideBrief(['tools/ci/mq-add.ts', 'tests/repo/a.test.ts', 'ideas/done/x.md', 'src/core/sim.ts'], briefPaths(idea))).toEqual(['src/core/sim.ts']);
    expect(outsideBrief(['src/x.ts'], [])).toEqual([]);
  });

  it('mq-add.sh warns on a foreign commit and refuses a file outside the brief', () => {
    const { repo, git } = tempRepo('mq-checks-');
    git('checkout', '-q', '-b', 'feat');
    mkdirSync(join(repo, 'ideas', 'done'), { recursive: true });
    mkdirSync(join(repo, 'src'));
    writeFileSync(join(repo, 'ideas', 'done', 'wp-4.md'), '# i\n\n## Files\ntools/ci/a.ts\n');
    writeFileSync(join(repo, 'src', 'first.ts'), 'export const f = 1;\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'part one (wp-9)');
    writeFileSync(join(repo, 'src', 'other.ts'), 'export const x = 1;\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'Add it (wp-4)');
    const r = run(repo, ['feat']);
    expect(r.stderr).toContain('1 commit(s) that do not belong to wp-4');
    expect(r.status).toBe(78);
    expect(r.stderr).toContain('src/other.ts');
    expect(existsSync(join(repo, 'mq.queue'))).toBe(false);
    expect(run(repo, ['feat'], { MQ_ADD_SKIP_CHECKS: '1' }).status).toBe(0);
  });
});

describe('mq-add brief check on a branch joining several ideas', () => {
  it('compares with the brief of the idea the row subject names, else with the newest commit\'s', () => {
    const { repo, git } = tempRepo('mq-joined-');
    git('checkout', '-q', '-b', 'feat');
    mkdirSync(join(repo, 'ideas', 'done'), { recursive: true });
    mkdirSync(join(repo, 'src'));
    for (const n of ['a', 'b']) {
      writeFileSync(join(repo, 'ideas', 'done', `wp-${n}.md`), `---\nstatus: done\n---\n# i\n\n## Files\nsrc/${n}.ts\n`);
      writeFileSync(join(repo, 'src', `${n}.ts`), 'export const x = 1;\n');
      git('add', '-A');
      git('commit', '-q', '-m', `Add ${n} (wp-${n})`);
    }
    git('checkout', '-q', 'main'); // no eslint or vitest run: the branch is not the checked-out one
    for (const args of [['feat'], ['feat', 'Merge b (wp-b)'], ['feat', 'Merge both, no tag']]) {
      const r = run(repo, args);
      expect(r.status, args.join(' ')).toBe(78);
      expect(r.stderr).toContain('files outside the brief (ideas/done/wp-b.md):\n  src/a.ts');
    }
    expect(existsSync(join(repo, 'mq.queue'))).toBe(false);
    const joined = run(repo, ['feat', 'Merge a and b (joined-1)']);
    expect(joined.status, joined.stderr).toBe(0);
  });
});

describe('treeGuardTests', () => {
  it('lists the whole-tree guards when a test file or tests/ path changed', () => {
    expect(treeGuardTests(['tests/repo/x.test.ts'])).toEqual(TREE_GUARD_TESTS);
    expect(treeGuardTests(['tests/helpers/h.ts'])).toEqual(TREE_GUARD_TESTS);
  });
  it('is empty for docs-only or non-test changes, and drops guards missing from the tree', () => {
    expect(treeGuardTests(['docs/a.md', 'ideas/brainstorm/x.md'])).toEqual([]);
    expect(treeGuardTests(['a.test.ts'], (f) => f.endsWith('floor.test.ts'))).toEqual(['tests/repo/test-timeout-floor.test.ts']);
  });
});

describe('ideaLinkTests', () => {
  const list = (): string[] => ['tests/repo/a-idea.test.ts', 'tests/repo/src-idea-paths.test.ts'];
  it('selects every idea test when ideas/, docs/, tests/e2e/, src/game/, src/ui/ or known-red.json changed', () => {
    for (const f of ['ideas/done/x.md', 'tools/ci/known-red.json', 'tests/e2e/a.spec.ts', 'docs/A.md', 'src/game/g.ts', 'src/ui/u.ts']) expect(ideaLinkTests([f], list)).toEqual(list());
  });
  it('selects none for a core-only or unrelated change', () => {
    expect(ideaLinkTests(['src/core/a.ts', 'tools/ci/y.ts', 'tests/repo/x.test.ts'], list)).toEqual([]);
  });
  it('listIdeaTests globs the real tree and includes src-idea-paths', () => {
    expect(listIdeaTests()).toContain('tests/repo/src-idea-paths.test.ts');
    expect(listIdeaTests().every((f) => /idea.*\.test\.ts$/.test(f))).toBe(true);
  });
});
