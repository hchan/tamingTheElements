import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DONE = join(__dirname, '..', '..', 'ideas', 'done');

/** Done ideas that still hold a bare TODO line. This list may only shrink: fill the file, then delete its entry. */
const ALLOWLIST: readonly string[] = [
  'bake-rig-test-sleeps.md',
  'builder-no-leftover-waits.md',
  'builder-no-stash-revert-recipe.md',
  'coord-tick-starved-pool.md',
  'detect-tick-inbox.md',
  'e2e-durations-refresh.md',
  'e2e-route-tests-tested-sha-red.md',
  'file-token-ideas-1201.md',
  'fix-red-pool-target-pins.md',
  'gate-fast-poll-env-lenient.md',
  'gate-continue-after-first-failure.md',
  'gate-fast-always-pin-tests.md',
  'known-red-titles-exist.md',
  'idea-scaffold-local-date.md',
  'idle-look-proto-key.md',
  'lobby-panel-embedded-wrap.md',
  'mq-add-wait-min-bounds.md',
  'nightly-fix-loop-always-writes-status.md',
  'online-matchticks-strict-parse.md',
  'pad-bindings-section-dom-test.md',
  'pc-load-t4-gate-reserved.md',
  'pc-load-t1-builders-no-pc.md',
  'pc-load-t3-ctl-dedupe.md',
  'pc-load-t2-single-poll.md',
  'pool-check-sim-blocked-body.md',
  'pool-claim-hygiene.md',
  'pool-next-candidate-hygiene.md',
  'pool-next-skip-unmerged-done.md',
  'pool-queue-depth-test-hermetic.md',
  'pyramid-s6a.md',
  'remote-e2e-tests-worktree-head.md',
  'repo-tests-embedded-git-noise.md',
  'sim-cli-seeds-strict-2.md',
  'slo-check-tests.md',
  'sim-mts-args-strict.md',
  'smoke-swiftshader-no-skip.md',
  'touched-specs-budget-nan.md',
  'tick-lock-upload-timeout-hang.md',
  'unexport-app-1201r-5.md',
  'unexport-ui-bench-1201u.md',
  'tour-opening-cli-args-strict.md',
  'tte-run-test-red-pc.md',
  'unexport-app-1201r-3.md',
  'unexport-app-1201r-4.md',
  'unexport-app-1201r-1.md',
  'unexport-app-1201r-6.md',
  'unexport-views-1201t.md',
  'weather-band-zoom-and-ambient.md',
];

function offenders(): string[] {
  return readdirSync(DONE)
    .filter((f) => f.endsWith('.md'))
    .filter((f) => readFileSync(join(DONE, f), 'utf8').split('\n').some((l) => l.trim() === 'TODO'))
    .sort();
}

describe('ideas/done bodies', () => {
  it('bare TODO lines occur only in allowlisted files (the list can only shrink)', () => {
    const extra = offenders().filter((f) => !ALLOWLIST.includes(f));
    expect(extra, 'fill these ideas instead of leaving TODO, or finish them with real text').toEqual([]);
  });
  it('slo-fail-closed.md has no bare TODO line', () => {
    expect(offenders()).not.toContain('slo-fail-closed.md');
  });
});
