/**
 * Skip cache for `gate:fast` and `check:builder` (always-5 C3): a green run on an identical (tree, base tree, toolchain)
 * is not repeated. Stamps `fast-<key>.json` / `builder-<key>.json` live next to gate:commit's in `<git-common-dir>/tte-gate/`
 * (gate-git.ts writeStamp). Kind lattice: commit > fast > builder; a weaker stamp never satisfies a stronger check.
 * Only gate-fast.ts and check-builder.ts import this file; gate:commit, the PC gate and the nightly never read these stamps
 * (pinned by tests/repo/gate-cache.test.ts). Bypass: `--force` or TTE_GATE_CACHE=0. Docs/TESTING.md "Fast gate".
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { gitOk, readStamp, treeKey, writeStamp } from './gate-git';
import { currentPlatform } from './platform';

export type CacheKind = 'builder' | 'fast';
/** Max stamp age: time-dependent tests (known-red expiry, Date.now) must not be trusted for long. */
export const MAX_AGE_MS = 12 * 3600_000;

const sha1 = (s: string): string => createHash('sha1').update(s).digest('hex');

export interface EnvInputs {
  node: string;
  pnpm: string;
  platform: string;
  arch: string;
  modulesHash: string;
  lockHash: string;
  oracle: boolean;
  env: Readonly<Record<string, string | undefined>>;
}

/** Fingerprint of everything outside the git tree that can change a verdict. */
export function envFingerprint(i: EnvInputs): string {
  const vars = Object.keys(i.env)
    .filter((k) => /^(TTE_|VITEST_|CI$)/.test(k) && k !== 'VITEST_MAX_WORKERS' && k !== 'TTE_GATE_CACHE' && i.env[k] !== undefined)
    .sort()
    .map((k) => `${k}=${i.env[k]}`);
  return sha1(JSON.stringify([i.node, i.pnpm, i.platform, i.arch, i.modulesHash, i.lockHash, i.oracle, vars]));
}

export const cacheKey = (tree: string, baseTree: string, kind: CacheKind, fp: string): string => sha1(`${tree}|${baseTree}|${kind}|${fp}`);

/** Stamp kinds that satisfy a check, strongest first. */
export const satisfiedBy = (kind: CacheKind): readonly ('commit' | CacheKind)[] => (kind === 'fast' ? ['commit', 'fast'] : ['commit', 'fast', 'builder']);

export const ageOk = (finishedAt: unknown, now: number, maxMs = MAX_AGE_MS): boolean => {
  const t = typeof finishedAt === 'string' ? Date.parse(finishedAt) : NaN;
  return Number.isFinite(t) && now - t >= 0 && now - t <= maxMs;
};

export const cacheDisabled = (argv: readonly string[], env: Readonly<Record<string, string | undefined>>): boolean => argv.includes('--force') || env['TTE_GATE_CACHE'] === '0';

export interface Hit {
  kind: 'commit' | CacheKind;
  treeShort: string;
  baseShort: string;
  ageMin: number;
}
export interface Ctx {
  cwd: string;
  tree: string;
  baseTree: string;
  fp: string;
  pnpm: string;
}

const fileHash = (p: string): string => (existsSync(p) ? sha1(readFileSync(p, 'utf8')) : '');

export function makeCtx(cwd: string, base: string): Ctx | undefined {
  const baseTree = gitOk(cwd, ['rev-parse', `${base}^{tree}`]);
  if (!baseTree) return undefined;
  const pnpm = spawnSync('corepack', ['pnpm', '--version'], { cwd, encoding: 'utf8' }).stdout.trim();
  const fp = envFingerprint({
    node: process.version,
    pnpm,
    platform: currentPlatform(),
    arch: process.arch,
    modulesHash: fileHash(join(cwd, 'node_modules/.modules.yaml')),
    lockHash: fileHash(join(cwd, 'node_modules/.pnpm/lock.yaml')),
    oracle: existsSync(join(cwd, '.oracle')),
    env: process.env,
  });
  return { cwd, tree: treeKey(cwd, 'worktree'), baseTree, fp, pnpm };
}

/** A green stamp that satisfies `kind` for this (tree, base, toolchain), or undefined. Corrupt or old stamps are misses. */
export function lookup(ctx: Ctx, kind: CacheKind, now = Date.now()): Hit | undefined {
  for (const k of satisfiedBy(kind)) {
    const name = k === 'commit' ? `commit-${ctx.tree}.json` : `${k}-${cacheKey(ctx.tree, ctx.baseTree, k, ctx.fp)}.json`;
    const s = readStamp(ctx.cwd, name);
    if (!s || !ageOk(s['finishedAt'], now)) continue;
    if (k === 'commit' && (s['node'] !== process.version || s['pnpm'] !== ctx.pnpm)) continue;
    return { kind: k, treeShort: ctx.tree.slice(0, 7), baseShort: ctx.baseTree.slice(0, 7), ageMin: Math.round((now - Date.parse(s['finishedAt'] as string)) / 60_000) };
  }
  return undefined;
}

export const hitLine = (label: string, h: Hit): string => `${label}: cache hit tree ${h.treeShort} base ${h.baseShort} (${h.kind}, ${h.ageMin} min old; --force reruns)`;

/** Record a green run; no stamp when the tree changed during the run. */
export function record(ctx: Ctx, kind: CacheKind): boolean {
  if (treeKey(ctx.cwd, 'worktree') !== ctx.tree) return false;
  const key = cacheKey(ctx.tree, ctx.baseTree, kind, ctx.fp);
  writeStamp(ctx.cwd, `${kind}-${key}.json`, { schema: 1, key, tree: ctx.tree, baseTree: ctx.baseTree, kind, finishedAt: new Date().toISOString(), node: process.version, pnpm: ctx.pnpm });
  return true;
}
