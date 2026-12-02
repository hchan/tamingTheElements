/**
 * `pnpm check:builder [--base <ref>]`: the builder-only targeted check (always-5 S7). Changed files (vs base, default main, plus
 * untracked) -> `vitest related --run` + `tsc -b` + eslint on the changed files, run one after another under cpu-slot.ts so only
 * TTE_CPU_SLOTS run at once. A risky path (risk-paths.ts) prints "risky: run full gate:fast" and runs gate:fast instead. The
 * vitest worker cap (VITEST_MAX_WORKERS, load-aware via loadEnv) applies. The merger still runs gate:fast (docs/TESTING.md).
 */
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cacheDisabled, hitLine, lookup, makeCtx, record } from './gate-cache';
import { loadEnv } from './gate-steps';
import { classify } from './risk-paths';
import { dataFileTests } from './data-file-tests';
import { decidePlacement } from './check-builder-route';
import { needsCleanTree } from './clean-tree-test';
import { realPcDeps, remoteConfigured, repoRoot, runOnPc } from './gate-pc';

const LINTABLE = /\.(ts|tsx|mts|cjs|js|mjs)$/;
const TESTABLE = /\.(ts|tsx|mts|js|mjs)$/;

export interface BuilderPlan {
  risky: boolean;
  reason: string;
  /** pnpm argument lists, run in order. */
  steps: string[][];
}

/** Pure planner: changed list -> pnpm argv lists. `exists` filters deleted paths. */
export function planBuilder(changed: readonly string[], exists: (p: string) => boolean = existsSync): BuilderPlan {
  const verdict = classify(changed);
  if (verdict.risk === 'risky') return { risky: true, reason: verdict.reason, steps: [['gate:fast']] };
  const live = changed.filter((p) => exists(p));
  const steps: string[][] = [];
  const tests = live.filter((p) => TESTABLE.test(p));
  if (tests.length) steps.push(['exec', 'vitest', 'related', '--run', '--passWithNoTests', ...tests]);
  // JSON read at runtime is invisible to `related`: run the repo tests that name it (data-file-tests.ts).
  const dataTests = dataFileTests(live);
  if (dataTests.length) steps.push(['exec', 'vitest', 'run', '--project', 'repo', ...dataTests]);
  // `pnpm typecheck`, the command merge:queue runs (pinned by tests/repo/builder-typecheck-matches-merge.test.ts).
  steps.push(['typecheck']);
  const lint = live.filter((p) => LINTABLE.test(p));
  if (lint.length) steps.push(['exec', 'eslint', '--cache', '--cache-strategy', 'content', '--cache-location', '.scratch/eslintcache', ...lint]);
  return { risky: false, reason: verdict.reason, steps };
}

export function parseBase(argv: readonly string[]): string {
  const i = argv.indexOf('--base');
  return i >= 0 ? (argv[i + 1] ?? 'main') : 'main';
}

function changedFiles(base: string): string[] {
  const git = (a: string[]): string[] => execFileSync('git', a, { encoding: 'utf8' }).split('\n').filter(Boolean);
  return [...new Set([...git(['diff', '--no-renames', '--name-only', base]), ...git(['ls-files', '--others', '--exclude-standard'])])];
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  const base = parseBase(argv);
  const changed = changedFiles(base);
  const plan = planBuilder(changed);
  if (plan.risky) console.log(`risky: run full gate:fast (${plan.reason})`);
  // The risky path delegates to gate:fast, which has its own cache; the builder stamp is only for the targeted run.
  const ctx = plan.risky || cacheDisabled(argv, process.env) ? undefined : makeCtx(process.cwd(), base);
  const hit = ctx && lookup(ctx, 'builder');
  if (hit) {
    console.log(hitLine('check:builder', hit));
    return 0;
  }
  // Route (offload-routes.json check:builder): PC first when a remote is set and the tree is committed; runOnPc falls back
  // (returns undefined) when the PC is unreachable or busy, and a red PC result is final.
  const pcOnly = argv.includes('--pc-only');
  const dirty = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim() !== '';
  // Risk rows under tools/ci or tests/repo: also run the related repo tests in a clean Linux-like worktree of HEAD (clean-tree-test.ts).
  if (plan.risky && needsCleanTree(changed)) {
    if (dirty) console.log('check:builder: tree not committed; skipping test:clean-tree (commit first)');
    else {
      const ct = spawnSync('corepack', ['pnpm', 'test:clean-tree', '--base', base], { stdio: 'inherit', env: loadEnv() });
      if (ct.status !== 0) { console.log('check:builder FAIL: pnpm test:clean-tree'); return ct.status ?? 1; }
    }
  }
  if (pcOnly && !plan.risky) { console.log('check:builder: not a risk row; use check:pc'); return 2; }
  const where = decidePlacement({ risky: plan.risky, remoteConfigured: remoteConfigured(repoRoot()), pcReachable: true, treeCommitted: !dirty, forceMac: argv.includes('--mac') || process.env['TTE_BUILDER_PLACEMENT'] === 'mac', pcOnly });
  console.log(`check:builder placement: ${where.placement} (${where.reason})`);
  if (where.placement === 'none') return 94;
  if (where.placement === 'pc') {
    const rc = await runOnPc(realPcDeps(repoRoot()));
    if (rc !== undefined) {
      if (rc === 0 && ctx) record(ctx, 'builder');
      return rc;
    }
    if (pcOnly) { console.log('check:builder: PC unusable and --pc-only forbids the Mac fallback'); return 94; }
  }
  const env = loadEnv();
  for (const args of plan.steps) {
    const r = spawnSync('corepack', ['pnpm', ...(plan.risky ? [...args, '--base', base, ...argv.filter((a) => a === '--force')] : args)], { stdio: 'inherit', env });
    if (r.status !== 0) { console.log(`check:builder FAIL: pnpm ${args.slice(0, 3).join(' ')}`); return r.status ?? 1; }
  }
  if (ctx) record(ctx, 'builder');
  console.log('check:builder pass (the merger still runs gate:fast)');
  return 0;
}

if (process.argv[1]?.endsWith('check-builder.ts')) void main().then((c) => process.exit(c));
