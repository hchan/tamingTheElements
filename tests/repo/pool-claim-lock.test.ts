import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ClaimLockBusyError, EXIT_CLAIM_LOCK_BUSY, LOCK_STALE_MS, lockIsStale, withClaimLock } from '../../tools/ci/pool-claim-lock';
import { retryDelayMs } from '../../tools/ci/pool-claim-wait';
import { EXIT_SIM_BUSY } from '../../tools/ci/pool-check';

describe('claim exclusive lock', () => {
  const tsx = join(process.cwd(), 'node_modules/.bin/tsx');
  const script = join(process.cwd(), 'tools/ci/pool-check.ts');
  const scratch = join(process.cwd(), '.scratch/pool-claim-exclusive-lock');
  const spawnClaim = (cwd: string, slug: string): Promise<number> => new Promise((res) => {
    const c = spawn(tsx, [script, slug, '--claim', '--sim', 'yes', '--force'], { cwd, env: { ...process.env, TTE_POOL_BATTERY: '90', TTE_POOL_RACE_DELAY_MS: '1500' }, stdio: 'ignore' });
    c.on('close', (code) => { res(code ?? -1); });
  });
  it('two concurrent --claim --sim yes runs: exactly one wins (0), the other gets 12', async () => {
    mkdirSync(scratch, { recursive: true });
    const repo = mkdtempSync(join(scratch, 'repo-'));
    try {
      spawnSync('git', ['init', '-q'], { cwd: repo });
      mkdirSync(join(repo, '.claude'), { recursive: true });
      writeFileSync(join(repo, '.claude/agent-pool.on'), '');
      mkdirSync(join(repo, 'ideas/brainstorm'), { recursive: true });
      for (const s of ['race-a', 'race-b']) writeFileSync(join(repo, `ideas/brainstorm/${s}.md`), '---\nstatus: idea\n---\n# x\n');
      const codes = await Promise.all([spawnClaim(repo, 'race-a'), spawnClaim(repo, 'race-b')]);
      expect(codes.slice().sort((a, b) => a - b)).toEqual([0, EXIT_SIM_BUSY]);
    } finally { rmSync(repo, { recursive: true, force: true }); }
  }, 60_000);
  it('recovers a lock whose holder pid is dead and one that is too old; keeps a live fresh one', () => {
    mkdirSync(scratch, { recursive: true });
    const base = mkdtempSync(join(scratch, 'lock-'));
    try {
      const dead = join(base, 'dead');
      mkdirSync(dead);
      writeFileSync(join(dead, 'pid'), '2147483646');
      expect(lockIsStale(dead, Date.now())).toBe(true);
      const live = join(base, 'live');
      mkdirSync(live);
      writeFileSync(join(live, 'pid'), String(process.pid));
      expect(lockIsStale(live, Date.now())).toBe(false);
      expect(lockIsStale(live, Date.now() + LOCK_STALE_MS + 1000)).toBe(true);
      const root = join(base, 'root');
      mkdirSync(join(root, 'claims.lock'), { recursive: true });
      writeFileSync(join(root, 'claims.lock', 'pid'), '2147483646');
      expect(withClaimLock(root, () => 'ok')).toBe('ok');
      expect(existsSync(join(root, 'claims.lock'))).toBe(false);
    } finally { rmSync(base, { recursive: true, force: true }); }
  });
  it('a busy live lock throws ClaimLockBusyError (named exit code 20), not a bare Error', () => {
    mkdirSync(scratch, { recursive: true });
    const root = mkdtempSync(join(scratch, 'busy-'));
    try {
      mkdirSync(join(root, 'claims.lock'));
      writeFileSync(join(root, 'claims.lock', 'pid'), String(process.pid));
      expect(() => withClaimLock(root, () => 'x', 60)).toThrow(ClaimLockBusyError);
      expect(EXIT_CLAIM_LOCK_BUSY).toBe(20);
      expect(existsSync(join(root, 'claims.lock'))).toBe(true);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  it('retryDelayMs adds jitter only when given', () => {
    expect(retryDelayMs('retry in 2 min', 700)).toBe(120_700);
    expect(retryDelayMs('retry in 2 min')).toBe(120_000);
  });
});
