import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fallbackLogFile, logFallback, parseFallbacks, readFallbacks, reportLines } from '../../tools/ci/fallback-log';
import { allGood, runSelftest, verdict } from '../../tools/ci/fallbacks-selftest';
import { RERUN_ENV, classifyRed, rerunArgv, rerunOk, runGrouped, unitSpecs, withTimeout } from '../../tools/ci/pc-gate-fallbacks';
import { repoRoot as repo } from './helpers/repo-root';

let root: string;
beforeEach(() => { mkdirSync(join(repo, '.scratch'), { recursive: true }); root = mkdtempSync(join(repo, '.scratch', 'gate-fallbacks-test-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe('fallback log', () => {
  it('appends one json line per use to the env path and counts uses per id', () => {
    const env = { TTE_GATE_FALLBACK_LOG: join(root, 'sub', 'f.jsonl') };
    expect(fallbackLogFile(env)).toBe(env.TTE_GATE_FALLBACK_LOG);
    expect(logFallback(env, { id: 'status-fallback', trigger: 'a\nb', outcome: 'x' }, new Date(0))).toBe(true);
    logFallback(env, { id: 'status-fallback', trigger: 't', outcome: 'x' });
    logFallback(env, { id: 'red-classify', trigger: 't', outcome: 'flaky' });
    const text = readFileSync(env.TTE_GATE_FALLBACK_LOG, 'utf8');
    expect(text.trim().split('\n')).toHaveLength(3);
    expect(parseFallbacks(`${text}garbage\n`)[0]).toEqual({ ts: '1970-01-01T00:00:00.000Z', id: 'status-fallback', trigger: 'a b', outcome: 'x' });
    const rep = reportLines(readFallbacks(env));
    expect(rep.find((l) => l.startsWith('status-fallback:'))).toContain('2 uses');
    expect(rep.find((l) => l.startsWith('red-classify:'))).toContain('1 use,');
  });
  it('falls back to $HOME/claudetmp and never throws without a file', () => {
    expect(fallbackLogFile({ HOME: '/h' })).toBe('/h/claudetmp/gate-fallbacks.jsonl');
    expect(logFallback({}, { id: 'status-fallback', trigger: 't', outcome: 'o' })).toBe(false);
  });
});

describe('red-classify', () => {
  it('only an all-unit-spec red is classified', () => {
    expect(unitSpecs(['tests/repo/a.test.ts', './tests/repo/a.test.ts:12:3'])).toEqual(['tests/repo/a.test.ts']);
    expect(unitSpecs(['tests/repo/a.test.ts', 'typecheck'])).toEqual([]);
    expect(unitSpecs(['e2e/x.spec.ts'])).toEqual([]);
    expect(unitSpecs([])).toEqual([]);
  });
  it('passes alone = flaky, fails alone = real, cannot run = unknown, no rerun = null', async () => {
    const f = ['tests/repo/worktree-prune.test.ts'];
    expect((await classifyRed(f, () => Promise.resolve(true)))?.verdict).toBe('flaky');
    expect((await classifyRed(f, () => Promise.resolve(false)))?.verdict).toBe('real');
    expect((await classifyRed(f, () => Promise.resolve(undefined)))?.verdict).toBe('unknown');
    expect((await classifyRed(f, () => Promise.reject(new Error('x'))))?.verdict).toBe('unknown');
    expect(await classifyRed(f, undefined)).toBeNull();
    expect(await classifyRed(['lint'], () => Promise.resolve(true))).toBeNull();
  });
  it('withTimeout resolves undefined for a promise that never settles', async () => {
    expect(await withTimeout(new Promise<number>(() => undefined), 10)).toBeUndefined();
    expect(await withTimeout(Promise.resolve(3), 1000)).toBe(3);
  });
});

describe('red-classify rerun', () => {
  it('pins the exact command: corepack everywhere, vitest inside cpu-slot', () => {
    expect(rerunArgv(['tests/repo/a.test.ts'])).toEqual(['corepack', 'pnpm', 'exec', 'tsx', 'tools/ci/cpu-slot.ts', '--', 'corepack', 'pnpm', 'exec', 'vitest', 'run', 'tests/repo/a.test.ts']);
  });
  it('disables the cpu-fallback (which exits 0 after typecheck only) and waits for a slot', () => {
    expect(RERUN_ENV).toEqual({ TTE_CPU_FALLBACK_CMD: '', TTE_CPU_LOAD_WAIT: '1', TTE_REQUIRE_FULL_GATE: '1' });
  });
  it('only exit 0 is flaky and exit 1 is real; every other code is unknown', () => {
    expect(rerunOk(0)).toBe(true);
    expect(rerunOk(1)).toBe(false);
    for (const c of [75, 76, 77, 127, 2, null]) expect(rerunOk(c)).toBeUndefined();
  });
  it('a timeout kills the whole process group: no leftover child', async () => {
    const pidFile = join(root, 'child.pid');
    const code = await runGrouped(['sh', '-c', `sleep 47 & echo $! > ${pidFile}; wait`], { cwd: root, timeoutMs: 400 });
    expect(code).toBeNull();
    const pid = Number(readFileSync(pidFile, 'utf8').trim());
    expect(pid).toBeGreaterThan(1);
    let alive = true;
    const deadline = Date.now() + 10_000;
    while (alive && Date.now() < deadline) {
      try { process.kill(pid, 0); await new Promise((r) => setTimeout(r, 50)); } catch { alive = false; }
    }
    expect(alive).toBe(false);
  });
  it('a normal exit code is passed through', async () => {
    expect(await runGrouped(['sh', '-c', 'exit 1'], { cwd: root, timeoutMs: 5000 })).toBe(1);
  });
});

describe('fallbacks:selftest', () => {
  it('fires, works, logs and reports all three fallbacks in a scratch dir', async () => {
    const r = await runSelftest(root);
    expect(r.map(verdict)).toEqual([
      'red-classify: fired+worked, log line written, report counts it',
      'status-fallback: fired+worked, log line written, report counts it',
    ]);
    expect(allGood(r)).toBe(true);
    expect(readFallbacks({ TTE_GATE_FALLBACK_LOG: join(root, 'gate-fallbacks.jsonl') })).toHaveLength(2);
  });
  it('the CLI exits 0 and prints one line per fallback', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/fallbacks-selftest.ts', root], { timeout: 120_000, cwd: repo, encoding: 'utf8', env: { ...process.env, TTE_GATE_FALLBACK_LOG: '/nonexistent/never-used.jsonl' } });
    expect(r.status).toBe(0);
    expect(r.stdout.trim().split('\n')).toHaveLength(2);
    expect(r.stdout).not.toContain('NOT fired');
  });
  it('allGood is false when a fallback did not fire', () => {
    const ok = { id: 'status-fallback' as const, fired: true, worked: true, logged: true, reported: true, detail: '' };
    expect(allGood([ok])).toBe(false);
  });
});
