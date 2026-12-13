// tools/sim/low-races/mat.sh and tools/sim/ai-measure.sh must validate argv before creating files or starting tournaments.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { repoRoot } from '../../tools/repo-root';
import { hasZsh } from './helpers/has-zsh';

let dir: string;
let work: string;
let calls: string;
beforeEach(() => {
  dir = mkdtempSync(join(repoRoot, '.scratch', 'sh-sim-argv-'));
  const bin = join(dir, 'bin');
  work = join(dir, 'work');
  calls = join(dir, 'calls.log');
  mkdirSync(bin);
  mkdirSync(work);
  writeFileSync(join(bin, 'corepack'), `#!/bin/sh\necho "$@" >> "${calls}"\nexit 0\n`);
  chmodSync(join(bin, 'corepack'), 0o755);
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function run(script: string, shell: string, args: string[]) {
  return spawnSync(shell, [join(repoRoot, script), ...args], {
    cwd: work,
    encoding: 'utf8',
    timeout: 60_000,
    env: { ...process.env, PATH: `${join(dir, 'bin')}:${process.env.PATH ?? ''}` },
  });
}
const noEffects = () => {
  expect(existsSync(calls)).toBe(false);
};

describe('mat.sh', () => {
  const S = 'tools/sim/low-races/mat.sh';
  it('--help prints usage, exit 0, creates nothing', () => {
    const r = run(S, 'bash', ['--help']);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/usage/i);
    expect(existsSync(join(work, '--help'))).toBe(false);
    expect(existsSync(join(repoRoot, '--help'))).toBe(false);
    noEffects();
  });
  it.each([[['-x']], [[]]])('bad args %j exit 2, nothing created', (args) => {
    const r = run(S, 'bash', args);
    expect(r.status).toBe(2);
    expect(existsSync(join(work, '-x'))).toBe(false);
    expect(existsSync(join(repoRoot, '-x'))).toBe(false);
    noEffects();
  });
});

describe.skipIf(!hasZsh)('ai-measure.sh', () => {
  const S = 'tools/sim/ai-measure.sh';
  it('--help prints usage, exit 0, creates nothing', () => {
    const r = run(S, 'zsh', ['--help']);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/usage/i);
    expect(existsSync(join(repoRoot, '--help'))).toBe(false);
    noEffects();
  });
  it.each([[[]], [['-x']], [['out', 'abc']], [['out', '0']], [['out', '4', 'x']], [['out', '4', '4', '-1']]])(
    'bad args %j exit 2, nothing created',
    (args) => {
      const r = run(S, 'zsh', args);
      expect(r.status).toBe(2);
      expect(existsSync(join(work, 'out'))).toBe(false);
      expect(existsSync(join(repoRoot, '-x'))).toBe(false);
      noEffects();
    },
  );
  it('unwritable out dir exits 1 before any tournament', () => {
    const file = join(dir, 'afile');
    writeFileSync(file, 'x');
    const r = run(S, 'zsh', [join(file, 'sub')]);
    expect(r.status).toBe(1);
    noEffects();
    expect(readFileSync(file, 'utf8')).toBe('x');
  });
});
