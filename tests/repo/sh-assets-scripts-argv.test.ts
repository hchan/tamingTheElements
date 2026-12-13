import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const REPO = resolve('.');
mkdirSync(join(REPO, '.scratch'), { recursive: true });
const tmp = mkdtempSync(join(REPO, '.scratch', 'assets-argv-'));
const calls = join(tmp, 'calls.log');
const stubBin = join(tmp, 'bin');
mkdirSync(stubBin, { recursive: true });
for (const name of ['python3', 'python', 'pip', 'uv']) {
  const f = join(stubBin, name);
  writeFileSync(f, `#!/bin/sh\necho "${name} $*" >> "${calls}"\nexit 0\n`);
  chmodSync(f, 0o755);
}
// Fake hero-sd venv so the old smoke.sh would pass its venv check and run for real.
const fakeVenv = join(tmp, 'venv');
mkdirSync(join(fakeVenv, 'bin'), { recursive: true });
writeFileSync(join(fakeVenv, 'bin', 'python'), `#!/bin/sh\necho "venvpython $*" >> "${calls}"\nexit 0\n`);
chmodSync(join(fakeVenv, 'bin', 'python'), 0o755);

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true });
});

function run(script: string, args: string[], env: Record<string, string> = {}) {
  rmSync(calls, { force: true });
  const r = spawnSync('sh', [script, ...args], {
    cwd: REPO,
    encoding: 'utf8',
    timeout: 60_000,
    env: { PATH: `${stubBin}:${process.env.PATH ?? ''}`, HOME: tmp, ...env },
  });
  const log = existsSync(calls) ? readFileSync(calls, 'utf8') : '';
  return { status: r.status, out: r.stdout + r.stderr, log };
}

describe('tools/assets scripts check argv before acting', () => {
  it('smoke.sh --help exits 0 and creates nothing', () => {
    const dir = join(REPO, '.scratch', 'hero-sd-smoke');
    const had = existsSync(dir);
    const r = run('tools/assets/hero-sd/smoke.sh', ['--help'], { HERO_SD_VENV: fakeVenv });
    expect(r.status).toBe(0);
    expect(r.out).toMatch(/usage/i);
    expect(r.log).toBe('');
    expect(existsSync(dir)).toBe(had);
    if (!had) rmSync(dir, { recursive: true, force: true });
  });

  it('smoke.sh rejects an unknown argument with exit 2', () => {
    const dir = join(REPO, '.scratch', 'hero-sd-smoke');
    const had = existsSync(dir);
    const r = run('tools/assets/hero-sd/smoke.sh', ['bogus'], { HERO_SD_VENV: fakeVenv });
    expect(r.status).toBe(2);
    expect(existsSync(dir)).toBe(had);
    if (!had) rmSync(dir, { recursive: true, force: true });
  });

  it('setup-venvs.sh venv bogus exits 2 with no create call', () => {
    const r = run('tools/assets/setup-venvs.sh', ['venv', 'bogus'], { CLAUDETMP: join(tmp, 'ct'), PYTHON: join(stubBin, 'python3') });
    expect(r.status).toBe(2);
    expect(r.log).toBe('');
    expect(existsSync(join(tmp, 'ct', 'venv'))).toBe(false);
  });

  it('setup-venvs.sh venv --help prints usage, exits 0 and creates nothing', () => {
    const r = run('tools/assets/setup-venvs.sh', ['venv', '--help'], { CLAUDETMP: join(tmp, 'ct'), PYTHON: join(stubBin, 'python3') });
    expect(r.status).toBe(0);
    expect(r.log).toBe('');
    expect(existsSync(join(tmp, 'ct', 'venv'))).toBe(false);
  });

  it('setup-venvs.sh --dry-run still lists creates without calling python', () => {
    const r = run('tools/assets/setup-venvs.sh', ['--dry-run', 'venv'], { CLAUDETMP: join(tmp, 'ct'), PYTHON: join(stubBin, 'python3') });
    expect(r.status).toBe(0);
    expect(r.out).toContain('create');
    expect(r.log).toBe('');
  });
});
