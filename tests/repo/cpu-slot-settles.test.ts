import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { acquireLock, makeOwner } from '../../tools/ci/gate-locks';

/**
 * Process-level regression for cpu-slot-exit-13-unsettled-await: the real wrapper (tools/ci/cpu-slot.ts) must always settle.
 * Node exits 13 when the main promise is only waiting on an unref'd handle or a never-evaluated module; every path here must
 * exit with the child's code or the documented fallback/cancel code, never 13. Locks live under the worktree .scratch/.
 */
import { repoRoot as ROOT } from './helpers/repo-root';
const SCRATCH = join(ROOT, '.scratch', 'cpu-slot-settles');
mkdirSync(SCRATCH, { recursive: true });
const base = mkdtempSync(join(SCRATCH, 'run-'));
afterAll(() => { rmSync(base, { recursive: true, force: true }); });

const TSX = join(ROOT, 'node_modules', '.bin', 'tsx');
let n = 0;
function env(lockRoot: string, extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const drop = new Set(['CI', 'TTE_CPU_SLOT_HELD', 'TTE_CPU_SLOT_SKIP', 'TTE_CPU_SLOTS', 'TTE_REQUIRE_FULL_GATE', 'TTE_CPU_SLOT_QUEUE', 'TTE_CPU_LOAD_WAIT']);
  const e: NodeJS.ProcessEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !drop.has(k)));
  return { ...e, TTE_CPU_LOCK_ROOT: lockRoot, TTE_CPU_LOAD_CAP: '100000', TTE_CPU_SLOT_NO_DOCS_ONLY: '1', TTE_CPU_SLOT_NO_CANCEL: '1', ...extra };
}
function freshRoot(): string { const r = join(base, `l${String(++n)}`); mkdirSync(r, { recursive: true }); return r; }
const wrapperArgs = (child: string[]): string[] => ['tools/ci/cpu-slot.ts', '--', ...child];

describe('cpu-slot wrapper always settles (never exit 13)', () => {
  it('slot free: exits with the child exit code', () => {
    const r = spawnSync(TSX, wrapperArgs(['node', '-e', 'process.exit(0)']), { cwd: ROOT, env: env(freshRoot()), encoding: 'utf8', timeout: 60_000 });
    expect(r.status, r.stderr).toBe(0);
  });

  it('cancel probe enabled (default): a free slot still runs the child and exits 0, never 13', () => {
    // KNOWN trigger: the dynamic import of cpu-slot-cancel inside withSlot. Run from a non-git cwd so the probe cannot cancel.
    const cwd = join(base, 'nogit');
    mkdirSync(cwd, { recursive: true });
    const e = env(freshRoot());
    delete e['TTE_CPU_SLOT_NO_CANCEL'];
    const r = spawnSync(TSX, [join(ROOT, 'tools/ci/cpu-slot.ts'), '--', 'node', '-e', 'process.exit(0)'], { cwd, env: e, encoding: 'utf8', timeout: 60_000 });
    expect(r.status, r.stderr).toBe(0);
  });

  it('child exits non-zero: the wrapper passes that code through', () => {
    const r = spawnSync(TSX, wrapperArgs(['node', '-e', 'process.exit(7)']), { cwd: ROOT, env: env(freshRoot()), encoding: 'utf8', timeout: 60_000 });
    expect(r.status, r.stderr).toBe(7);
  });

  it('slots full, wait cap reached: exits 75 with the NOT run line, no fallback', () => {
    const root = freshRoot();
    expect(acquireLock({ root, maxAgeMs: 3600_000 }, 'cpu-slot-1', makeOwner('held by test', Date.now()))).toBe(true);
    const r = spawnSync(TSX, wrapperArgs(['node', '-e', 'process.exit(0)']), {
      cwd: ROOT, encoding: 'utf8', timeout: 60_000,
      env: env(root, { TTE_CPU_SLOTS: '1', TTE_CPU_SLOT_POLL_MS: '20', TTE_CPU_SLOT_TIMEOUT_MS: '150', TTE_CPU_FALLBACK_CMD: 'node -e process.exit(5)' }),
    });
    expect(r.status, r.stderr).toBe(75);
    expect(r.stderr).toContain('command NOT run');
    expect(r.stderr).not.toContain('manual fallback');
  });

  it('slots full, wait cap reached, no fallback command: documented timeout exit 75', () => {
    const root = freshRoot();
    expect(acquireLock({ root, maxAgeMs: 3600_000 }, 'cpu-slot-1', makeOwner('held by test', Date.now()))).toBe(true);
    const r = spawnSync(TSX, wrapperArgs(['node', '-e', 'process.exit(0)']), {
      cwd: ROOT, encoding: 'utf8', timeout: 60_000,
      env: env(root, { TTE_CPU_SLOTS: '1', TTE_CPU_SLOT_POLL_MS: '20', TTE_CPU_SLOT_TIMEOUT_MS: '150', TTE_CPU_FALLBACK_CMD: '' }),
    });
    expect(r.status, r.stderr).toBe(75);
  });

  it('SIGTERM while queued: exits 143 with the still-queued line', async () => {
    const root = freshRoot();
    expect(acquireLock({ root, maxAgeMs: 3600_000 }, 'cpu-slot-1', makeOwner('held by test', Date.now()))).toBe(true);
    // Run the wrapper under node directly (not the tsx launcher, which puts a parent process in front of it), so SIGTERM reaches the wrapper itself.
    const child = spawn(process.execPath, ['--import', 'tsx', ...wrapperArgs(['node', '-e', 'process.exit(0)'])], {
      cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'], timeout: 60_000,
      env: env(root, { TTE_CPU_SLOTS: '1', TTE_CPU_SLOT_POLL_MS: '50', TTE_CPU_SLOT_TIMEOUT_MS: '600000' }),
    });
    let err = '';
    child.stderr.on('data', (d: Buffer) => { err += d.toString(); });
    const done = new Promise<string>((res) => { child.on('close', (code, sig) => { res(`code=${String(code)} signal=${String(sig)}`); }); });
    try {
      // Wait until the wrapper is demonstrably queued (its wait ticket exists), then terminate it.
      const deadline = Date.now() + 40_000;
      while (!/waiting, queue position/.test(err) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 100));
      expect(err).toContain('waiting, queue position');
      child.kill('SIGTERM');
      const exit = await done;
      expect(exit, err).toBe('code=143 signal=null');
      expect(err).toContain('terminated while still queued');
    } finally { child.kill('SIGKILL'); }
  });
});
