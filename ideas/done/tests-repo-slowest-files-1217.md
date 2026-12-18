---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---

# tests/repo slowest files (1217)

One full `vitest run tests/repo` (Mac at load about 20, 1317 tests) was timed; top 15 files by wall time:

| file | ms | tests |
|---|---|---|
| gpu-jobs-cli.test.ts | 285499 | 23 |
| ability-usage.test.ts | 74583 | 39 |
| fun-gate.test.ts | 68838 | 4 |
| worktree-prune.test.ts | 41181 | 29 |
| nightly-fix-land-real-git.test.ts | 38943 | 14 |
| pool-queue-depth.test.ts | 37924 | 12 |
| pc-job-tested-sha.test.ts | 35058 | 8 |
| disk-guard-tick-tiers.test.ts | 30537 | 10 |
| disk-guard-exit-status.test.ts | 30325 | 9 |
| disk-guard-prune-tier1.test.ts | 25303 | 4 |
| pc-probe.test.ts | 24557 | 47 |
| gpu-queue-raw-client.test.ts | 20210 | 5 |
| nightly-push-real-git.test.ts | 18595 | 13 |
| e2e-server.test.ts | 15382 | 10 |
| wait-until.test.ts | 14147 | 26 |

## Fixes (test files only, same assertions)

- gpu-jobs-cli: every unreachable-PC call slept the real 3 s + 8 s connect backoff (transient ssh stderr is retried).
  The down cases now use a refused-connect stderr, which retryConnect treats as final. Alone: 290.7 s -> 17.4 s.
- ability-usage: the Arcade round robin ran 3 times; the measurement and move-usage tests now share one run (the
  determinism re-run stays separate). Alone: 76.6 s -> 52.8 s (-31%).
- fun-gate: 6 sim runs -> 4 (read-only tests share a memoised report; both determinism re-runs kept).
  Alone: 67.5 s -> 49.1 s, 43.4 s on a re-run at lower load (load differed between runs, so estimate).

Remaining candidates: worktree-prune, nightly-fix-land-real-git, pool-queue-depth, pc-job-tested-sha, disk-guard-*.
