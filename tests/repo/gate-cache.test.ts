import { execFileSync } from 'node:child_process';
import { globSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ageOk, cacheDisabled, cacheKey, envFingerprint, lookup, record, satisfiedBy, type Ctx, type EnvInputs } from '../../tools/ci/gate-cache';
import { stampDir, treeKey, writeStamp } from '../../tools/ci/gate-git';

const inputs: EnvInputs = { node: 'v22.1.0', pnpm: '10.0.0', platform: 'darwin', arch: 'arm64', modulesHash: 'm', lockHash: 'l', oracle: false, env: {} };

describe('gate-cache pure logic', () => {
  it('fingerprint changes with node, pnpm, install hashes, oracle and TTE env, not with worker cap or the cache switch', () => {
    const f = envFingerprint(inputs);
    expect(envFingerprint({ ...inputs, node: 'v22.2.0' })).not.toBe(f);
    expect(envFingerprint({ ...inputs, pnpm: '10.1.0' })).not.toBe(f);
    expect(envFingerprint({ ...inputs, modulesHash: 'x' })).not.toBe(f);
    expect(envFingerprint({ ...inputs, lockHash: 'x' })).not.toBe(f);
    expect(envFingerprint({ ...inputs, oracle: true })).not.toBe(f);
    expect(envFingerprint({ ...inputs, env: { TTE_FOO: '1' } })).not.toBe(f);
    expect(envFingerprint({ ...inputs, env: { VITEST_MAX_WORKERS: '3', TTE_GATE_CACHE: '1', PATH: 'x' } })).toBe(f);
  });
  it('key changes with base tree and kind', () => {
    const k = cacheKey('t', 'b', 'fast', 'f');
    expect(cacheKey('t', 'b2', 'fast', 'f')).not.toBe(k);
    expect(cacheKey('t', 'b', 'builder', 'f')).not.toBe(k);
    expect(cacheKey('t2', 'b', 'fast', 'f')).not.toBe(k);
  });
  it('lattice: commit satisfies fast, builder never satisfies fast', () => {
    expect(satisfiedBy('fast')).toEqual(['commit', 'fast']);
    expect(satisfiedBy('builder')).toEqual(['commit', 'fast', 'builder']);
  });
  it('age expiry and garbage timestamps', () => {
    const now = Date.parse('2026-11-27T12:00:00Z');
    expect(ageOk('2026-11-27T11:00:00Z', now)).toBe(true);
    expect(ageOk('2026-11-26T23:00:00Z', now)).toBe(false);
    expect(ageOk('2026-11-27T13:00:00Z', now)).toBe(false);
    expect(ageOk('nope', now)).toBe(false);
    expect(ageOk(undefined, now)).toBe(false);
  });
  it('--force and TTE_GATE_CACHE=0 bypass', () => {
    expect(cacheDisabled([], {})).toBe(false);
    expect(cacheDisabled(['--force'], {})).toBe(true);
    expect(cacheDisabled([], { TTE_GATE_CACHE: '0' })).toBe(true);
  });
});

describe('gate-cache pins', () => {
  it('only gate-fast.ts and check-builder.ts import gate-cache (gate:commit, PC gate and nightly never read these stamps)', () => {
    const users = globSync(['tools/**/*.ts', 'tests/**/*.ts']).filter((f) => /from '\.{1,2}\/(.*\/)?gate-cache'/.test(readFileSync(f, 'utf8')));
    expect(users.filter((f) => f.startsWith('tools/')).sort()).toEqual(['tools/ci/check-builder.ts', 'tools/ci/gate-fast-dedupe.ts', 'tools/ci/gate-fast.ts']);
  });
});

describe('gate-cache with a real git repo', () => {
  let dir = '';
  const sh = (...a: string[]): string => execFileSync('git', a, { timeout: 60_000, cwd: dir, encoding: 'utf8' }).trim();
  const ctxFor = (base: string): Ctx => ({ cwd: dir, tree: treeKey(dir, 'worktree'), baseTree: sh('rev-parse', `${base}^{tree}`), fp: 'fp', pnpm: '10' });
  beforeAll(() => {
    mkdirSync('.scratch', { recursive: true });
    dir = mkdtempSync(join(process.cwd(), '.scratch', 'gate-cache-'));
    sh('init', '-q', '-b', 'main');
    sh('config', 'user.email', 't@t');
    sh('config', 'user.name', 't');
    writeFileSync(join(dir, 'a.txt'), '1\n');
    sh('add', '.');
    sh('commit', '-qm', 'one');
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('hit after record, miss after an edit, hit again after revert', () => {
    expect(lookup(ctxFor('main'), 'fast')).toBeUndefined();
    expect(record(ctxFor('main'), 'fast')).toBe(true);
    expect(lookup(ctxFor('main'), 'fast')?.kind).toBe('fast');
    writeFileSync(join(dir, 'a.txt'), '2\n');
    expect(lookup(ctxFor('main'), 'fast')).toBeUndefined();
    writeFileSync(join(dir, 'a.txt'), '1\n');
    expect(lookup(ctxFor('main'), 'fast')).toMatchObject({ kind: 'fast' });
  });
  it('a builder stamp does not satisfy fast; a commit stamp does', () => {
    sh('checkout', '-q', '-b', 'other');
    writeFileSync(join(dir, 'o.txt'), 'o\n');
    sh('add', '.');
    sh('commit', '-qm', 'other');
    record(ctxFor('main'), 'builder');
    expect(lookup(ctxFor('main'), 'builder')?.kind).toBe('builder');
    expect(lookup(ctxFor('main'), 'fast')).toBeUndefined();
    const c = ctxFor('main');
    writeStamp(dir, `commit-${c.tree}.json`, { schema: 1, finishedAt: new Date().toISOString(), node: process.version, pnpm: '10' });
    expect(lookup(c, 'fast')?.kind).toBe('commit');
    writeStamp(dir, `commit-${c.tree}.json`, { schema: 1, finishedAt: new Date().toISOString(), node: 'v0', pnpm: '10' });
    expect(lookup(c, 'fast')).toBeUndefined();
  });
  it('a corrupt stamp is a miss', () => {
    const c = ctxFor('main');
    writeFileSync(join(stampDir(dir), `fast-${cacheKey(c.tree, c.baseTree, 'fast', c.fp)}.json`), '{oops');
    expect(lookup(c, 'fast')).toBeUndefined();
  });
  it('no-ff merge hits the stamp recorded on the branch against main; a moved main misses', () => {
    sh('checkout', '-q', 'main');
    sh('checkout', '-q', '-b', 'feat');
    writeFileSync(join(dir, 'f.txt'), 'f\n');
    sh('add', '.');
    sh('commit', '-qm', 'feat');
    expect(record(ctxFor('main'), 'fast')).toBe(true);
    sh('checkout', '-q', 'main');
    sh('merge', '-q', '--no-ff', '-m', 'Merge feat', 'feat');
    expect(lookup(ctxFor('HEAD~1'), 'fast')?.kind).toBe('fast');
    // main moves first: the merge base differs from the builder's, so the stamp no longer applies
    sh('checkout', '-q', '-b', 'feat2', 'HEAD~1');
    writeFileSync(join(dir, 'g.txt'), 'g\n');
    sh('add', '.');
    sh('commit', '-qm', 'feat2');
    record(ctxFor('HEAD~1'), 'fast');
    sh('checkout', '-q', 'main');
    writeFileSync(join(dir, 'h.txt'), 'h\n');
    sh('add', '.');
    sh('commit', '-qm', 'main moves');
    sh('merge', '-q', '--no-ff', '-m', 'Merge feat2', 'feat2');
    expect(lookup(ctxFor('HEAD~1'), 'fast')).toBeUndefined();
    expect(readdirSync(stampDir(dir)).some((n) => n.startsWith('fast-'))).toBe(true);
  });
});
