import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseBase } from '../../tools/ci/changed-files';

// changedFiles uses the process cwd, so it runs in a tsx subprocess inside a throwaway repo under .scratch/.
import { repoRoot as ROOT } from './helpers/repo-root';
import { scratchGit } from './scratch-git-testkit';
const SCRATCH = join(ROOT, '.scratch', 'changed-files-test');
const TSX = join(ROOT, 'node_modules', '.bin', 'tsx');
const MODULE = join(ROOT, 'tools', 'ci', 'changed-files.ts');

let repo: string;
const git = scratchGit(() => repo);

function run(call: string): string[] {
  const script = join(SCRATCH, 'run.mts');
  writeFileSync(script, `import { changedFiles } from ${JSON.stringify(MODULE)};\nprocess.stdout.write(JSON.stringify(${call}));\n`);
  return (JSON.parse(execFileSync(TSX, [script], { cwd: repo, encoding: 'utf8', timeout: 180_000 })) as string[]).sort();
}

beforeEach(() => {
  mkdirSync(SCRATCH, { recursive: true });
  repo = mkdtempSync(join(SCRATCH, 'repo-'));
  git('init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'keep.ts'), 'x\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
});
afterEach(() => { rmSync(repo, { recursive: true, force: true }); });

describe('changedFiles (tools/ci/changed-files.ts)', () => {
  it('lists an untracked non-ASCII path (é.ts) by its real name', () => {
    writeFileSync(join(repo, 'é.ts'), 'x\n');
    expect(run(`changedFiles('main')`)).toEqual(['é.ts']);
  });

  it('committedOnly lists committed non-ASCII paths and ignores untracked ones', () => {
    git('checkout', '-q', '-b', 'work');
    writeFileSync(join(repo, 'é.ts'), 'x\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'work');
    writeFileSync(join(repo, 'late.ts'), 'x\n');
    expect(run(`changedFiles('main', { committedOnly: true })`)).toEqual(['é.ts']);
  });
});

describe('parseBase (tools/ci/changed-files.ts)', () => {
  it('defaults to main, takes --base, and honours a custom default', () => {
    expect(parseBase([])).toBe('main');
    expect(parseBase(['--base', 'abc'])).toBe('abc');
    expect(parseBase([], 'HEAD~1')).toBe('HEAD~1');
    expect(parseBase(['--base'], 'HEAD~1')).toBe('HEAD~1');
    expect(parseBase(['--base', '--json'])).toBe('main');
    expect(parseBase(['--base=abc'])).toBe('abc');
    expect(parseBase(['--base', '--x'], 'HEAD~1')).toBe('HEAD~1');
  });

  it('treats an empty value as missing instead of diffing against an empty ref', () => {
    expect(parseBase(['--base', ''])).toBe('main');
    expect(parseBase(['--base='])).toBe('main');
    expect(parseBase(['--base', ''], 'HEAD~1')).toBe('HEAD~1');
    expect(parseBase(['--base=', '--json'], 'HEAD~1')).toBe('HEAD~1');
  });
});
