// Direct tests for loadKnownRed and gitIsAfter (tools/ci/known-red.ts): they decide which reds are excused for the push.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { gitIsAfter, loadKnownRed, loadKnownRedResult } from '../../tools/ci/known-red';

const scratch = resolve(__dirname, '../../.scratch/known-red-load-test');
mkdirSync(scratch, { recursive: true });
const made: string[] = [];
function fakeRoot(json?: string): string {
  const root = mkdtempSync(join(scratch, 'root-'));
  made.push(root);
  mkdirSync(join(root, 'tools/ci'), { recursive: true });
  if (json !== undefined) writeFileSync(join(root, 'tools/ci/known-red.json'), json);
  return root;
}
afterAll(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

describe('loadKnownRed', () => {
  it('returns valid entries from {entries: [...]}', () => {
    const root = fakeRoot(JSON.stringify({ entries: [{ file: 'a.spec.ts', titleIncludes: 'x' }, { file: 'b.spec.ts', titleIncludes: 'y', kind: 'unit' }] }));
    expect(loadKnownRed(root).map((e) => e.file)).toEqual(['a.spec.ts', 'b.spec.ts']);
  });

  it('returns [] when the file is missing (today: no error)', () => {
    expect(loadKnownRed(fakeRoot())).toEqual([]);
  });

  it('throws on torn JSON instead of returning an empty list', () => {
    const root = fakeRoot('{"entries": [{"file": "a.spec.ts", "titleIncl');
    expect(() => loadKnownRed(root)).toThrow();
  });

  it('skips rows missing file or titleIncludes, bad kind, and fixed ones', () => {
    const root = fakeRoot(JSON.stringify({ entries: [
      { file: 'ok.spec.ts', titleIncludes: 'keep' },
      { titleIncludes: 'no file' },
      { file: 'no-title.spec.ts' },
      { file: 'empty.spec.ts', titleIncludes: '' },
      { file: 'badkind.spec.ts', titleIncludes: 'k', kind: 'nope' },
      { file: 'fixed.spec.ts', titleIncludes: 'f', status: 'fixed' },
      null,
    ] }));
    expect(loadKnownRed(root).map((e) => e.file)).toEqual(['ok.spec.ts']);
  });
});

describe('loadKnownRedResult', () => {
  it('returns the list and no warning for a good file', () => {
    expect(loadKnownRedResult(fakeRoot(JSON.stringify({ entries: [{ file: 'a.spec.ts', titleIncludes: 'x' }] })))).toEqual({ list: [{ file: 'a.spec.ts', titleIncludes: 'x' }] });
  });
  it('returns an empty list plus the warning text for a corrupt file', () => {
    const r = loadKnownRedResult(fakeRoot('{"entries": [{"file'));
    expect(r.list).toEqual([]);
    expect(r.warning).toContain('known-red.json');
  });
});

describe('gitIsAfter', () => {
  const repo = mkdtempSync(join(scratch, 'repo-'));
  made.push(repo);
  const run = (...a: string[]): string => {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd: repo, encoding: 'utf8', timeout: 30_000 });
    if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
  };
  run('init', '-q');
  run('commit', '-q', '--allow-empty', '-m', 'red');
  const red = run('rev-parse', 'HEAD');
  run('commit', '-q', '--allow-empty', '-m', 'pass');
  const pass = run('rev-parse', 'HEAD');
  const isAfter = gitIsAfter(repo);

  it('a pass after the red is true', () => { expect(isAfter(pass, red)).toBe(true); });
  it('a pass before the red is false', () => { expect(isAfter(red, pass)).toBe(false); });
  it('the same sha is false', () => { expect(isAfter(red, red)).toBe(false); });
  it('an unknown sha is not true, on either side', () => {
    const bogus = 'deadbeef'.repeat(5);
    expect(isAfter(bogus, red)).toBe(false);
    expect(isAfter(pass, bogus)).toBe(false);
  });
});
