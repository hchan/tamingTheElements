import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

/** The global per-test timeout in vitest.config.ts (read from the source; the config does not export it). */
const globalMs = Number(/const TEST_TIMEOUT_MS = ([\d_]+);/.exec(readFileSync(join(ROOT, 'vitest.config.ts'), 'utf8'))?.[1]?.replaceAll('_', ''));

/** Trailing numeric timeout of a multi-line it()/test() (`}, 60_000);`) or a `{ timeout: N }` option. */
const OVERRIDE = /^\s*\},\s*([\d_]+)\);?\s*$|\{\s*timeout:\s*([\d_]+)\s*\}/;

/** Files that already pass a lower timeout (or a match like it, e.g. a spawn option) when this guard was added; shrink, never grow. */
const LEGACY = new Set([
  'src/core/agents/scripted-ai/index.test.ts',
  'src/game/app/banned-words-screens.dom.test.ts',
  'src/game/app/flow-battle.dom.test.ts',
  'src/game/app/flow-results.dom.test.ts',
  'src/game/app/flow-screens.dom.test.ts',
  'src/game/app/main.dom.test.ts',
  'src/testing/net/view-jump.test.ts',
  'tests/repo/ai-hard-stalemate-edge-dither.test.ts',
  'tests/repo/arcade-stale-seeds.test.ts',
  'tests/repo/browser-slot.test.ts',
  'tests/repo/coord-state-lease.test.ts',
  'tests/repo/cpu-slot-settles.test.ts',
  'tests/repo/disk-guard-finished-agents.test.ts',
  'tests/repo/disk-guard-nested-nightly-wt.test.ts',
  'tests/repo/disk-guard-prune-tier1.test.ts',
  'tests/repo/disk-guard-real-prune.test.ts',
  'tests/repo/disk-guard-tick-tiers.test.ts',
  'tests/repo/disk-guard-tier1-skip-reasons.test.ts',
  'tests/repo/disk-guard-tier6.test.ts',
  'tests/repo/e2e-raw-waits.test.ts',
  'tests/repo/gpu-client-review.test.ts',
  'tests/repo/gpu-jobs-cli.test.ts',
  'tests/repo/long-gate-verdict.test.ts',
  'tests/repo/pc-remote-upload-timeout.test.ts',
  'tests/repo/pool-check-blocked-by-deps.test.ts',
  'tests/repo/pool-check-running-gate.test.ts',
  'tests/repo/pool-claim-launched.test.ts',
  'tests/repo/pool-claim-lock.test.ts',
  'tests/repo/pool-claim-no-wait-record.test.ts',
  'tests/repo/pool-disk.test.ts',
  'tests/repo/pool-next-body-blocker.test.ts',
  'tests/repo/pool-next-subject-on-unmerged-branch.test.ts',
  'tests/repo/portrait-body-plans-py.test.ts',
  'tests/repo/portrait-mesh-py.test.ts',
  'tests/repo/pre-push-hook.test.ts',
  'tests/repo/rm-merged-worktrees-live.test.ts',
  'tests/repo/run-ledger.test.ts',
  'tests/repo/scout-already-done-check.test.ts',
  'tests/repo/smoke-budget.test.ts',
  'tests/repo/tick-lock.test.ts',
  'tests/repo/tracked-write-guard.test.ts',
  'tests/repo/tte-run.test.ts',
  'tests/sim/overlap-stalemate.test.ts',
]);

describe('per-test timeouts', () => {
  it('no test file sets a timeout below the global one', () => {
    expect(globalMs).toBeGreaterThan(0);
    const files = execFileSync('git', ['ls-files', 'tests', 'src'], { cwd: ROOT, encoding: 'utf8' })
      .split('\n')
      .filter((f) => f.endsWith('.test.ts') && !LEGACY.has(f));
    const low: string[] = [];
    for (const f of files) {
      readFileSync(join(ROOT, f), 'utf8').split('\n').forEach((line, i) => {
        const m = OVERRIDE.exec(line);
        const ms = Number((m?.[1] ?? m?.[2] ?? '').replaceAll('_', ''));
        if (m && ms < globalMs) low.push(`${f}:${String(i + 1)} ${String(ms)} ms`);
      });
    }
    expect(low, 'delete the override so the global timeout in vitest.config.ts applies').toEqual([]);
  });
});
