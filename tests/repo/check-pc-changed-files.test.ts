import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// changedFiles uses the process cwd, so it runs in a tsx subprocess inside a throwaway repo under .scratch/.
const ROOT = resolve(__dirname, '../..');
const SCRATCH = join(ROOT, '.scratch', 'check-pc-changed-files-test');
const TSX = join(ROOT, 'node_modules', '.bin', 'tsx');
const MODULE = join(ROOT, 'tools', 'ci', 'check-pc.ts');

let repo: string;
const git = (...a: string[]): string =>
  execFileSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' });
const put = (p: string, s = 'x\n'): void => {
  mkdirSync(dirname(join(repo, p)), { recursive: true });
  writeFileSync(join(repo, p), s);
};

function changed(base: string): string[] {
  const script = join(SCRATCH, 'run.mts');
  writeFileSync(script, `import { changedFiles } from ${JSON.stringify(MODULE)};\nprocess.stdout.write(JSON.stringify(changedFiles(process.argv[2])));\n`);
  return (JSON.parse(execFileSync(TSX, [script, base], { cwd: repo, encoding: 'utf8' })) as string[]).sort();
}

beforeEach(() => {
  mkdirSync(SCRATCH, { recursive: true });
  repo = mkdtempSync(join(SCRATCH, 'repo-'));
  git('init', '-q', '-b', 'main');
  put('keep.ts'); put('mod.ts'); put('gone.ts'); put('old name.ts', 'rename me\n'); put('dir/a b.ts');
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
});
afterEach(() => { rmSync(repo, { recursive: true, force: true }); });

describe('changedFiles (tools/ci/check-pc.ts)', () => {
  it('no changes gives an empty list', () => {
    expect(changed('main')).toEqual([]);
  });

  it('reports untracked, staged-added, modified and deleted files', () => {
    put('untracked.ts'); put('staged.ts');
    git('add', 'staged.ts');
    put('mod.ts', 'changed\n');
    unlinkSync(join(repo, 'gone.ts'));
    expect(changed('main')).toEqual(['gone.ts', 'mod.ts', 'staged.ts', 'untracked.ts']);
  });

  it('reports both the old and the new path of a rename (a gate must see the new file)', () => {
    renameSync(join(repo, 'old name.ts'), join(repo, 'new name.ts'));
    git('add', '-A');
    expect(changed('main')).toEqual(['new name.ts', 'old name.ts']);
  });

  it('keeps paths with spaces unquoted, in subdirectories too', () => {
    put('dir/a b.ts', 'edit\n'); put('dir/new file.ts');
    expect(changed('main')).toEqual(['dir/a b.ts', 'dir/new file.ts']);
  });

  it('diffs against the given base ref: committed work counts, plus uncommitted, with no duplicates', () => {
    put('committed.ts');
    git('add', '-A');
    git('commit', '-q', '-m', 'work');
    put('mod.ts', 'dirty\n'); put('committed.ts', 'dirty too\n');
    expect(changed('main')).toEqual(['committed.ts', 'mod.ts']);
    put('late.ts');
    expect(changed('HEAD')).toEqual(['committed.ts', 'late.ts', 'mod.ts']);
    expect(changed('HEAD~1')).toEqual(['committed.ts', 'late.ts', 'mod.ts']);
  });

  it('respects .gitignore for untracked files', () => {
    put('.gitignore', 'ignored/\n');
    git('add', '.gitignore');
    git('commit', '-q', '-m', 'ignore');
    put('ignored/x.ts'); put('seen.ts');
    expect(changed('HEAD')).toEqual(['seen.ts']);
  });

  // KNOWN-BUG:check-pc-quotepath
  it.fails('lists a non-ASCII path by its real name (git quotes it by default)', () => {
    put('café.ts');
    expect(changed('main')).toEqual(['café.ts']);
  });
});
