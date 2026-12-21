import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lookup, record, type Ctx } from '../../tools/ci/gate-cache';
import { stampDir, treeKey } from '../../tools/ci/gate-git';
import { cacheKey, makeCtx } from '../../tools/ci/gate-cache';
import { INFLIGHT_POLL_MS, dedupeFast, dedupeLoop, isFastCmd, pollMsFromEnv, type DedupeDeps } from '../../tools/ci/gate-fast-dedupe';

describe('gate:fast dedupe before the cpu-slot', () => {
  let dir = '';
  const sh = (...a: string[]): string => execFileSync('git', a, { timeout: 60_000, cwd: dir, encoding: 'utf8' }).trim();
  const ctx = (): Ctx => ({ cwd: dir, tree: treeKey(dir, 'worktree'), baseTree: sh('rev-parse', 'HEAD^{tree}'), fp: 'fp', pnpm: '10' });
  const held = new Set<string>();
  let slots = 0;
  /** One cpu-slot wrapper invocation as cpu-slot.ts runs it: dedupe first, a slot only when the result is 'run'. */
  const request = async (c: Ctx, onRun?: () => void): Promise<'hit' | 'ran'> => {
    const name = c.tree;
    const deps: DedupeDeps = {
      lookup: () => lookup(c, 'fast'),
      claim: () => (held.has(name) ? false : (held.add(name), true)),
      release: () => held.delete(name),
      sleep: () => {
        onRun?.();
        return Promise.resolve();
      },
      now: () => 0,
      log: () => undefined,
    };
    const r = await dedupeLoop(deps);
    if (r.kind === 'hit') return 'hit';
    slots++;
    record(c, 'fast');
    r.release();
    return 'ran';
  };

  const savedGit: Record<string, string> = {};
  beforeAll(() => {
    // An inherited GIT_DIR/GIT_INDEX_FILE (hook or gate env) would point the temp repo's git calls, and its stamp store, at the outer repo.
    for (const k of Object.keys(process.env)) if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR)$/.test(k)) { savedGit[k] = process.env[k] ?? ''; Reflect.deleteProperty(process.env, k); }
    mkdirSync('.scratch', { recursive: true });
    dir = mkdtempSync(join(process.cwd(), '.scratch', 'gate-fast-dedupe-'));
    sh('init', '-q', '-b', 'main');
    sh('config', 'user.email', 't@t');
    sh('config', 'user.name', 't');
    writeFileSync(join(dir, 'a.txt'), '1\n');
    sh('add', '.');
    sh('commit', '-qm', 'one');
    stampDir(dir);
  });
  afterAll(() => {
    Object.assign(process.env, savedGit);
    rmSync(dir, { recursive: true, force: true });
  });

  it('a second identical request takes no slot and reuses the stamp', async () => {
    expect(await request(ctx())).toBe('ran');
    expect(slots).toBe(1);
    expect(await request(ctx())).toBe('hit');
    expect(slots).toBe(1);
  });

  it('a dirty working tree invalidates the stamp', async () => {
    writeFileSync(join(dir, 'a.txt'), 'dirty\n');
    expect(await request(ctx())).toBe('ran');
    expect(slots).toBe(2);
  });

  it('a request queued behind an in-flight identical run waits and reuses its result without a slot', async () => {
    writeFileSync(join(dir, 'a.txt'), 'inflight\n');
    const c = ctx();
    held.add(c.tree); // another process runs this exact key
    const r = await request(c, () => {
      record(c, 'fast'); // the holder finishes green while we wait
      held.delete(c.tree);
    });
    expect(r).toBe('hit');
    expect(slots).toBe(2);
  });

  it('an in-flight run that fails leaves the waiter to run it itself', async () => {
    writeFileSync(join(dir, 'a.txt'), 'failing\n');
    const c = ctx();
    held.add(c.tree);
    expect(await request(c, () => held.delete(c.tree))).toBe('ran');
    expect(slots).toBe(3);
  });

  it('cpu-slot.ts wires the dedupe in and only gate-fast commands are deduped', () => {
    expect(readFileSync('tools/ci/cpu-slot.ts', 'utf8')).toContain('dedupeFast(');
    expect(isFastCmd(['tsx', 'tools/ci/gate-fast.ts', '--base', 'x'])).toBe(true);
    expect(isFastCmd(['tsx', 'tools/ci/gate.ts', 'commit'])).toBe(false);
  });

  it('TTE_GATE_FAST_POLL_MS falls back to the default unless digits only and > 0', () => {
    for (const bad of ['', 'abc', '-5', '0', '1.5', ' 7', '1e3']) expect(pollMsFromEnv(bad)).toBe(INFLIGHT_POLL_MS);
    expect(pollMsFromEnv(undefined)).toBe(INFLIGHT_POLL_MS);
    expect(pollMsFromEnv('250')).toBe(250);
  });

  it('dedupeFast logs the lease reclaim of a dead in-flight holder, whatever the real gate cache holds', async () => {
    // A fresh real-cache stamp for the repo's own HEAD vs HEAD~1 must not matter: the test runs in the temp repo.
    const real = makeCtx(process.cwd(), 'HEAD~1');
    if (real) record(real, 'fast');
    writeFileSync(join(dir, 'a.txt'), 'two\n');
    sh('commit', '-qam', 'two');
    const c = makeCtx(dir, 'HEAD~1');
    expect(c).toBeDefined();
    if (!c) return;
    const name = `fast-run-${cacheKey(c.tree, c.baseTree, 'fast', c.fp)}`;
    const root = mkdtempSync(join(resolve('.scratch'), 'dedupe-lease-'));
    const dead = 2 ** 22 + 54321;
    writeFileSync(join(root, `${name}.lease`), JSON.stringify({ name, pid: dead, token: 'tok', heartbeatAt: Date.now(), deadlineAt: Date.now() + 60_000, heartbeatMs: 60_000 }));
    record(c, 'fast'); // seed: a green stamp for this exact key (what a stale shared cache looks like)
    // Isolate: the stamp store must be the temp repo's own, and empty of stamps, so a cache hit cannot beat the lease path.
    const stamps = stampDir(dir);
    expect(resolve(stamps).startsWith(resolve(dir))).toBe(true);
    for (const f of readdirSync(stamps)) if (/^(fast|commit|push)-.*\.json$/.test(f)) rmSync(join(stamps, f));
    expect(lookup(c, 'fast')).toBeUndefined();
    const lines: string[] = [];
    const r = await dedupeFast(['tsx', 'tools/ci/gate-fast.ts'], root, { TTE_GATE_CACHE: '1' }, (m) => lines.push(m), dir);
    if (r?.kind === 'run') r.release();
    rmSync(root, { recursive: true, force: true });
    expect(lines.join('\n')).toContain(`holder pid ${String(dead)} is dead`);
  });
});
