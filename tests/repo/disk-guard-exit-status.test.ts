import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_POLL_SEC, hermetic } from './disk-guard-hermetic';
import { scratchGit } from './scratch-git-testkit';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

// Hermetic: HOME is a scratch dir and free space is stubbed. Only tier 7 is due (T7 above the stubbed free space).
function run(freeGb: number, extra: Record<string, string>, args: string[] = ['go'], setup?: (home: string) => void): { status: number | null; out: string } {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgx-'));
  const repo = join(dir, 'tamingTheElements');
  mkdirSync(repo);
  scratchGit(repo)('init', '-q', '-b', 'main');
  writeFileSync(join(dir, 'free.txt'), `${String(freeGb)}\n`);
  setup?.(dir);
  try {
    const r = spawnSync('bash', [SCRIPT, ...args], {
      encoding: 'utf8',
      timeout: 120_000,
      env: { ...hermetic(process.env), PATH: `${join(dir, 'bin')}:${process.env['PATH'] ?? ''}`, HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
        T1_GB: '40', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '0', T7_GB: '40', ...extra },
    });
    return { status: r.status, out: r.stdout + r.stderr };
  } finally {
    spawnSync('chmod', ['-R', 'u+w', dir], { timeout: 60_000 });
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('disk-guard failure counter is quiet', () => {
  it('prints no "No such file or directory" in a clean go run', () => {
    const r = run(30, {});
    expect(r.out).not.toContain('No such file or directory');
  });

  it('prints no "No such file or directory" in a failing-action go run', () => {
    const r = run(30, {}, ['go'], (home) => {
      const sub = join(home, '.Trash', 'locked');
      mkdirSync(sub, { recursive: true });
      writeFileSync(join(sub, 'f'), 'x');
      chmodSync(sub, 0o555);
    });
    expect(r.out).toContain('FAILED: empty Trash');
    expect(r.out).not.toContain('No such file or directory');
  });
});

// Tier 4 with stubs for pip3 and corepack, so the case does not depend on the installed pip (Apple's 21.x exits 1 on an empty cache).
const stubPip = (message: string) => (home: string): void => {
  const bin = join(home, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'pip3'), `#!/bin/sh\necho "${message}" >&2\nexit 1\n`, { mode: 0o755 });
  writeFileSync(join(bin, 'corepack'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
};

describe('disk-guard exit status is honest', () => {
  it('an already empty pip cache is not a failed action, even when pip exits 1 for it', () => {
    const r = run(30, { T4_GB: '40' }, ['go'], stubPip('ERROR: No matching packages'));
    expect(r.out).toContain('== tier 4');
    expect(r.out).not.toContain('FAILED');
    expect(r.status).toBe(0);
  });

  it('any other pip cache purge error is still a failed action', () => {
    const r = run(30, { T4_GB: '40' }, ['go'], stubPip('ERROR: permission denied'));
    expect(r.out).toContain('FAILED: pip cache purge');
    expect(r.out).toContain('permission denied');
    expect(r.status).toBe(1);
  });

  it('exits 0 for a clean go run with free space above the floor', () => {
    const r = run(30, {});
    expect(r.out).toContain('== tier 7');
    expect(r.status).toBe(0);
  });

  it('exits non-zero when an action fails (Trash holds an undeletable entry)', () => {
    const r = run(30, {}, ['go'], (home) => {
      const sub = join(home, '.Trash', 'locked');
      mkdirSync(sub, { recursive: true });
      writeFileSync(join(sub, 'f'), 'x');
      chmodSync(sub, 0o555);
    });
    expect(r.out).toContain('FAILED: empty Trash');
    expect(r.status).toBe(1);
  });

  it('exits non-zero when a tier stalls', () => {
    const r = run(30, { DISK_GUARD_STALL_TIER: '2', DISK_GUARD_TIER_SEC: '1', DISK_GUARD_STUB_TIERS: '1', T2_GB: '40' });
    expect(r.out).toContain('tier 2 stalled');
    expect(r.status).toBe(1);
  });

  it('a stall kill takes grandchildren too, not only direct children', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const pidFile = join(mkdtempSync(join(process.cwd(), '.scratch', 'dgpid-')), 'gc.pid');
    const r = run(30, { DISK_GUARD_STALL_TIER: '2', DISK_GUARD_TIER_SEC: '1', DISK_GUARD_STUB_TIERS: '1', T2_GB: '40', DISK_GUARD_STALL_PIDFILE: pidFile });
    expect(r.out).toContain('tier 2 stalled');
    const gc = Number(readFileSync(pidFile, 'utf8').trim());
    let alive = true;
    try { process.kill(gc, 0); } catch { alive = false; }
    if (alive) process.kill(gc, 'SIGKILL');
    rmSync(join(pidFile, '..'), { recursive: true, force: true });
    expect(alive).toBe(false);
  });

  it('exits non-zero when free space after is still under the floor', () => {
    const r = run(5, { DISK_GUARD_CHECK_FLOOR: '1' });
    expect(r.out).toContain('still under the floor');
    expect(r.status).toBe(1);
  });

  it('keeps exit 0 in dry and report modes with low space or a stalled tier', () => {
    expect(run(5, { DISK_GUARD_CHECK_FLOOR: '1' }, ['dry']).status).toBe(0);
    expect(run(5, { DISK_GUARD_STALL_TIER: '2', DISK_GUARD_TIER_SEC: '1', DISK_GUARD_STUB_TIERS: '1' }, ['report']).status).toBe(0);
  });

  it('keeps exit 0 in try mode for a failing action', () => {
    expect(run(30, {}, ['try', 'failing action', 'false']).status).toBe(0);
  });

  it('keeps the production poll at 1 s when DISK_GUARD_POLL_SEC is unset, and the tests use the fast knob', () => {
    expect(readFileSync(SCRIPT, 'utf8')).toContain('sleep "${DISK_GUARD_POLL_SEC:-1}"');
    expect(hermetic({}).DISK_GUARD_POLL_SEC).toBe(TEST_POLL_SEC);
  });
});
