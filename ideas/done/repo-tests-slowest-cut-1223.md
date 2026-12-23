---
status: done
added: 2026-12-23
priority: high
class: process
---

# Cut the slowest tests/repo files

A full `tests/repo` vitest project run takes about 830-950 s on the Mac under load (4038 suites) and hits every merge that falls back to
the whole project plus gate:commit. Profile the 10 slowest files, cut the top ones without losing an assertion (import and call instead
of spawning `pnpm exec tsx`, keep one spawn smoke per CLI, share setup, shrink fixtures).

## Outcome

Profiled the whole repo project (1590 files, 22012 tests, 0 failed; wall time per file, .scratch/slowest.md). Ten slowest: mq-add-subject 58.2 s,
nightly-fix-land-real-git 58.1, ability-usage 50.7 (one real 49 s Arcade round robin, sim work, kept), fun-gate 45.0 (sim, kept),
pc-probe-waiters 40.3, mq-add-guard 36.9, nightly-push-real-git 35.0, pc-probe 25.9, worktree-prune 25.0, gpu-jobs-cli 22.0. The mq-*,
nightly-* files belong to queued branches and were not touched. Cut (same assertions, run alone, so the before figure carries full-suite load):

- tests/repo/pc-probe-waiters.test.ts: 40.3 s -> 0.1 s. The `main` test now seeds a fresh cached probe, so it no longer runs the ssh detail script; it is about the waiters line.
- tests/repo/pc-probe.test.ts: 25.9 s -> 8.2 s. The transient-reset test and the `--json` down test pass an instant `sleep` (3 s + 5 s real backoff gaps each); `main` got an optional 5th `probeOpts` argument for that (tools/ci/pc-probe.ts).
- tests/repo/gpu-queue-raw-client.test.ts: 19.9 s -> 7.6 s. The unreachable-PC test uses a refused-connect stderr (final in retryConnect) instead of an 11 s backoff.

Not cut: ability-usage and fun-gate (sim work, determinism re-runs are assertions), ai-variety-summary (about 2 s in total, 4 short spawns), worktree-prune and gpu-jobs-cli (many small real-git or python calls, no single slow step).
