import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { changedBetween } from '../setup/tracked-write-guard';
import { repoRoot } from './helpers/repo-root';

const scratch = join(repoRoot, '.scratch');
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

// A throwaway git repo (own .git, under the gitignored .scratch/) holding one tracked file and one fixture test.
function fixture(testBody: string): string {
  mkdirSync(scratch, { recursive: true });
  const dir = mkdtempSync(join(scratch, 'guard-'));
  dirs.push(dir);
  const run = (...a: string[]): void => void execFileSync('git', ['-C', dir, ...a], { stdio: 'ignore', timeout: 60_000 });
  run('init', '-q');
  writeFileSync(join(dir, 'tracked.txt'), 'original\n');
  writeFileSync(join(dir, 'a.test.mjs'), testBody);
  writeFileSync(
    join(dir, 'vitest.config.mjs'),
    `export default { test: { globalSetup: [${JSON.stringify(join(repoRoot, 'tests/setup/global-tracked-guard.ts'))}], include: ['a.test.mjs'] } };\n`,
  );
  run('add', '.');
  run('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'init');
  return dir;
}

function runFixture(dir: string): { status: number | null; out: string } {
  const env = { ...process.env, TTE_TRACKED_GUARD_ROOT: dir };
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) Reflect.deleteProperty(env, k);
  const bin = join(repoRoot, 'node_modules/.bin/vitest');
  const r = spawnSync(bin, ['run', '--root', dir, '--config', join(dir, 'vitest.config.mjs')], { cwd: dir, env, encoding: 'utf8', timeout: 120_000 });
  return { status: r.status, out: r.stdout + r.stderr };
}

describe('tracked-write guard (globalSetup of the repo project)', () => {
  it('fails a run whose test writes a tracked file', () => {
    const dir = fixture(`import { writeFileSync } from 'node:fs';\nimport { it } from 'vitest';\nit('writes', () => { writeFileSync('tracked.txt', 'changed\\n'); });\n`);
    const r = runFixture(dir);
    expect(readFileSync(join(dir, 'tracked.txt'), 'utf8')).toBe('changed\n');
    expect(r.out).toContain('tracked-write-guard');
    expect(r.out).toContain('tracked.txt');
    expect(r.status).not.toBe(0);
  });

  it('passes a run that writes only untracked files', () => {
    const dir = fixture(`import { writeFileSync } from 'node:fs';\nimport { it } from 'vitest';\nit('writes', () => { writeFileSync('new.txt', 'x'); });\n`);
    const r = runFixture(dir);
    expect(r.out).not.toContain('tracked-write-guard');
    expect(r.status).toBe(0);
  });

  it('changedBetween reports only differing paths', () => {
    const a = new Map([['x', '1'], ['y', '2']]);
    const b = new Map([['x', '1'], ['z', '3']]);
    expect(changedBetween(a, b)).toEqual(['y', 'z']);
  });
});
