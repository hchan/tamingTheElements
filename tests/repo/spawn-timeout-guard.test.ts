import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_TIMEOUT_MS } from '../../vitest.config';

const root = resolve(import.meta.dirname, '../..');

// A tests/repo test that spawns a child process without a `timeout` option blocks its vitest worker for as long as the child
// hangs (hook-hardening took 845 s on the PC gate and only then reported the 240 s test timeout). Every spawn call must pass
// `timeout: <ms>` below TEST_TIMEOUT_MS, so a hung child fails fast and names itself. A call whose options are built elsewhere
// can carry a `spawn-timeout-ok: <why>` comment inside the call. Existing offenders are in LEGACY_OFFENDERS below (file -> number
// of unbounded calls); do not add to it, add a timeout instead.
const SPAWN = /\b(spawnSync|execFileSync|execSync)\(/g;

const LEGACY_OFFENDERS: Record<string, number> = {
  // Measured 2026-12-13: 212 files (names relative to tests/repo), each with this many spawn calls lacking a timeout.
  'ability-icons.test.ts': 1,
  'ai-variety-summary.test.ts': 1,
  'always5-metrics.test.ts': 1,
  'arcade-no-save-writes.test.ts': 1,
  'arcade-preview-unread.test.ts': 1,
  'auto-queue-chain-read-candidates.test.ts': 2,
  'auto-queue-chain.test.ts': 1,
  'bake-source-hash-args.test.ts': 1,
  'bakeoff-table.test.ts': 1,
  'base-check-deps.test.ts': 1,
  'beats-dir-guard.test.ts': 1,
  'board-paper-args.test.ts': 2,
  'browser-slot.test.ts': 3,
  'builder-result-exit-usage-hint.test.ts': 1,
  'builder-result-file.test.ts': 4,
  'builder-result-flag-validation.test.ts': 2,
  'builder-result-missing-gate-log.test.ts': 2,
  'builder-worktree-rule.test.ts': 1,
  'button-type.test.ts': 1,
  'changed-files.test.ts': 1,
  'check-pc-changed-files.test.ts': 1,
  'ci-tools-extra-args.test.ts': 1,
  'claude-prompt-script-refs.test.ts': 1,
  'claudetmp-scripts.test.ts': 6,
  'clean-tree-test.test.ts': 1,
  'commit-pipeline-n-flag.test.ts': 2,
  'coord-tick-branches-collect.test.ts': 2,
  'cpu-fallback.test.ts': 1,
  'depcruise-transpiler.test.ts': 1,
  'dev-shell-scripts.test.ts': 1,
  'dialog-role-aria.test.ts': 1,
  'disk-guard-90pct.test.ts': 6,
  'disk-guard-dry-run-env.test.ts': 2,
  'disk-guard-exit-status.test.ts': 2,
  'disk-guard-fail-closed.test.ts': 1,
  'disk-guard-finished-agents.test.ts': 2,
  'disk-guard-keeps-fix-worktrees.test.ts': 1,
  'disk-guard-log.test.ts': 6,
  'disk-guard-nested-nightly-wt.test.ts': 1,
  'disk-guard-prune-tier1.test.ts': 2,
  'disk-guard-real-prune.test.ts': 1,
  'disk-guard-reflog-idle.test.ts': 1,
  'disk-guard-tick-tiers.test.ts': 4,
  'disk-guard-tier1-skip-reasons.test.ts': 1,
  'disk-guard-tier6.test.ts': 1,
  'disk-guard-tier7.test.ts': 2,
  'docs-code-paths.test.ts': 1,
  'docs-fact-basenames.test.ts': 1,
  'docs-ideas-links.test.ts': 2,
  'docs-pnpm-scripts.test.ts': 1,
  'docs-vitest-projects.test.ts': 1,
  'dropped-test-cases-cli.test.ts': 1,
  'dropped-test-cases.test.ts': 2,
  'e2e-durations-args.test.ts': 1,
  'e2e-durations-corrupt.test.ts': 1,
  'e2e-p0.test.ts': 1,
  'e2e-port-argv.test.ts': 1,
  'e2e-port.test.ts': 1,
  'e2e-route-result-file.test.ts': 1,
  'e2e-route-worktree-head.test.ts': 1,
  'e2e-server.test.ts': 1,
  'e2e-slowest.test.ts': 1,
  'e2e-spec-banned-words.test.ts': 1,
  'evidence-shadow-report.test.ts': 2,
  'evidence-shadow-scan.test.ts': 2,
  'file-size.test.ts': 1,
  'frame-hook-shutdown.test.ts': 1,
  'fun-noise-cli.test.ts': 1,
  'game-ui-import-alias.test.ts': 1,
  'gate-cache.test.ts': 1,
  'gate-docs-only.test.ts': 1,
  'gate-evidence.test.ts': 2,
  'gate-fallbacks.test.ts': 1,
  'gate-fast-dedupe.test.ts': 1,
  'gate-git-dirty-paths-stamp.test.ts': 1,
  'gate-result-file.test.ts': 2,
  'gate-result-red-detail.test.ts': 2,
  'gate-result-write.test.ts': 3,
  'gate-stale-base-check.test.ts': 1,
  'gate-stale-base.test.ts': 1,
  'gate.test.ts': 1,
  'gen-frame-trace-args.test.ts': 1,
  'generator-args.test.ts': 1,
  'git-env-isolation.test.ts': 4,
  'git-quotepath-deploy-clean-tree.test.ts': 1,
  'git-quotepath.test.ts': 1,
  'gpu-ctl-py.test.ts': 1,
  'gpu-queue-raw-client.test.ts': 1,
  'guards-for-files-cli.test.ts': 1,
  'hazard-dodge-probe-args.test.ts': 1,
  'hero-finish-preview-args.test.ts': 1,
  'hero-sd-smoke.test.ts': 1,
  'hook-hardening.test.ts': 2,
  'idea-audit.test.ts': 1,
  'idea-move-keeps-front-matter.test.ts': 2,
  'idea-move-stale-args.test.ts': 2,
  'idea-relink-cli.test.ts': 2,
  'ideas-report-cli.test.ts': 1,
  'ideas-stale.test.ts': 1,
  'integrate-fx-art-hero-key.test.ts': 1,
  'key-fx-plate-args.test.ts': 1,
  'known-red-load.test.ts': 1,
  'lint-suppression-reason.test.ts': 1,
  'long-gate-verdict.test.ts': 1,
  'merge-batch.test.ts': 1,
  'merge-queue-head-main.test.ts': 2,
  'merge-queue-ledger-conflict.test.ts': 1,
  'merge-queue-recent-tests.test.ts': 1,
  'merge-queue-safety.test.ts': 7,
  'merge-queue-skip-merged.test.ts': 1,
  'merge-queue-stale-fork.test.ts': 1,
  'mjs-tools-argv.test.ts': 1,
  'mq-add-status.test.ts': 1,
  'mq-add-subject.test.ts': 2,
  'mq-markers.test.ts': 1,
  'mq-runner.test.ts': 1,
  'nightly-diagnose.test.ts': 4,
  'nightly-fix-land-real-git.test.ts': 2,
  'nightly-install.test.ts': 4,
  'nightly-push-env-scope.test.ts': 1,
  'nightly-push-gate-red.test.ts': 2,
  'nightly-push-gate-stale-env.test.ts': 2,
  'nightly-push-real-git.test.ts': 2,
  'nightly-sim.test.ts': 1,
  'nightly-watch-sleep-verify.test.ts': 1,
  'no-banned-words.test.ts': 2,
  'no-conflict-markers.test.ts': 1,
  'no-dead-exported-types.test.ts': 1,
  'no-dom-imports-in-tests.test.ts': 1,
  'no-focused-tests.test.ts': 1,
  'no-local-only-save-store.test.ts': 1,
  'no-low-test-timeouts.test.ts': 1,
  'no-orphan-game-modules.test.ts': 1,
  'no-stray-backup-files.test.ts': 2,
  'no-team-block-alias.test.ts': 1,
  'no-todo-in-src.test.ts': 1,
  'pc-gate-realdeps-missed-unknown.test.ts': 1,
  'pc-guard-hook.test.ts': 4,
  'pc-job-gate.test.ts': 1,
  'pc-job-waiter-pkill.test.ts': 3,
  'pc-job.test.ts': 2,
  'pc-probe.test.ts': 3,
  'pc-remote.test.ts': 1,
  'pc-setup.test.ts': 1,
  'pc-snapshot.test.ts': 1,
  'play-local-timeout.test.ts': 1,
  'playwright-forbid-only.test.ts': 1,
  'playwright-guard.test.ts': 1,
  'pool-check-blocked-by-deps.test.ts': 2,
  'pool-check-exit-propagation.test.ts': 1,
  'pool-check-next-done-parity.test.ts': 2,
  'pool-check-noclaim-unmerged-done.test.ts': 2,
  'pool-check-running-gate.test.ts': 2,
  'pool-check.test.ts': 6,
  'pool-claim-launched.test.ts': 2,
  'pool-claim-no-wait-record.test.ts': 2,
  'pool-disk.test.ts': 1,
  'pool-log.test.ts': 1,
  'pool-next-body-blocker.test.ts': 2,
  'pool-next-held-done-summary.test.ts': 2,
  'pool-next-none-and-frozen.test.ts': 2,
  'pool-next-stale-ideas-cli.test.ts': 2,
  'pool-next-subject-on-unmerged-branch.test.ts': 2,
  'pool-next-unmoved-move.test.ts': 4,
  'pool-next-unmoved-sweep.test.ts': 1,
  'pool-next.test.ts': 2,
  'pool-queue-depth.test.ts': 3,
  'portrait-body-plans-py.test.ts': 1,
  'portrait-mesh-py.test.ts': 2,
  'pre-push-hook.test.ts': 3,
  'push-alarm-hook.test.ts': 3,
  'push-main.test.ts': 1,
  'pusher.test.ts': 2,
  'red-superseded.test.ts': 1,
  'redmain-bisect.test.ts': 2,
  'redmain-fix-real-git.test.ts': 3,
  'reject-bare-sleep-loops-hook.test.ts': 2,
  'repo-map.test.ts': 2,
  'rm-merged-worktrees-live.test.ts': 2,
  'scout-already-done-check.test.ts': 1,
  'scout-brief-check.test.ts': 1,
  'script-usage-and-cd-guards.test.ts': 1,
  'setup-venvs-partial.test.ts': 1,
  'sh-assets-scripts-argv.test.ts': 1,
  'sh-scripts-hardening.test.ts': 3,
  'sh-sim-scripts-argv.test.ts': 1,
  'shader-no-setalpha.test.ts': 1,
  'shell-portability.test.ts': 1,
  'sim-cli-int.test.ts': 2,
  'sim-tools-unknown-flag-b.test.ts': 2,
  'sim-tools-unknown-flag.test.ts': 1,
  'slo-check-prints-exit.test.ts': 1,
  'slo-check-startedat-ack-argv.test.ts': 1,
  'slo-check.test.ts': 2,
  'smoke-budget.test.ts': 1,
  'sr-only-class.test.ts': 1,
  'storage-keys-unique.test.ts': 1,
  'team-weakness-args.test.ts': 1,
  'test-file-size.test.ts': 1,
  'test-timeout-floor.test.ts': 1,
  'tests-never-push-real-origin.test.ts': 2,
  'tools-ci-cli-referenced.test.ts': 1,
  'tools-unknown-flag-c.test.ts': 1,
  'touched-specs-quotepath.test.ts': 2,
  'touched-specs.test.ts': 2,
  'tracked-write-guard.test.ts': 2,
  'trap-ablation-args.test.ts': 1,
  'visual-run-args.test.ts': 1,
  'wait-until.test.ts': 2,
  'worktree-prune-cli.test.ts': 1,
  'worktree-prune.test.ts': 3,
  'wt-sync.test.ts': 1,
};

/** Returns the source text of each spawn call that has no `timeout` in its argument list. */
export function unboundedSpawns(text: string): string[] {
  const bad: string[] = [];
  for (const m of text.matchAll(SPAWN)) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    while (i < text.length && depth > 0) {
      const c = text[i];
      if (c === '(') depth++;
      else if (c === ')') depth--;
      i++;
    }
    const args = text.slice(start, i - 1);
    if (!/\btimeout\b/.test(args) && !/spawn-timeout-ok/.test(args)) bad.push(`${m[1] ?? 'spawn'}(${args.slice(0, 60).replace(/\s+/g, ' ')}`);
  }
  return bad;
}

/** Timeouts given as numeric literals must stay below the global test timeout. */
export function timeoutsAtOrAbove(text: string, limitMs: number): string[] {
  return [...text.matchAll(/\btimeout: ?([0-9_]+)\b/g)]
    .map((m) => Number((m[1] ?? '').replaceAll('_', '')))
    .filter((ms) => ms >= limitMs)
    .map(String);
}

describe('spawn timeout guard', () => {
  it('flags a bare spawnSync fixture', () => {
    expect(unboundedSpawns("spawnSync('sh', ['x.sh'], { encoding: 'utf8' });")).toHaveLength(1);
    expect(unboundedSpawns("execFileSync('git', ['status']);")).toHaveLength(1);
    expect(unboundedSpawns("spawnSync('sh', ['x.sh'], { timeout: 60_000 });")).toEqual([]);
    expect(unboundedSpawns("execFileSync('git', ['log', String(n)], { cwd, timeout: 30_000 });")).toEqual([]);
    expect(timeoutsAtOrAbove('{ timeout: 300_000 }', TEST_TIMEOUT_MS)).toEqual(['300000']);
  });

  it('no tests/repo spawn call lacks a timeout (beyond the legacy list)', () => {
    const files = execFileSync('git', ['ls-files', 'tests/repo/*.test.ts'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
      .split('\n')
      .filter((f) => f && f !== 'tests/repo/spawn-timeout-guard.test.ts');
    expect(files.length).toBeGreaterThan(100);
    const found: Record<string, number> = {};
    const high: string[] = [];
    for (const f of files) {
      const text = readFileSync(resolve(root, f), 'utf8');
      const n = unboundedSpawns(text).length;
      if (n > 0) found[f.replace('tests/repo/', '')] = n;
      for (const ms of timeoutsAtOrAbove(text, TEST_TIMEOUT_MS)) high.push(`${f}: timeout ${ms}`);
    }
    expect(found).toEqual(LEGACY_OFFENDERS);
    expect(high).toEqual([]);
  });
});
