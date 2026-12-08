---
status: done
added: 2026-11-30
---

# Builder vitest and typecheck on the PC, so ten builders do not drive laptop load to 45

Measured 2026-11-30: load1 reached 45 with ten builders; the PC ran only e2e and gate jobs. Each builder's `vitest`, `tsc` and `eslint` run on the Mac. Goal: a `pnpm check:pc [--files ..]` that submits typecheck, eslint of changed files and affected vitest to the PC unit lane via the existing job server and prints the failing file:line, and builder briefs use it instead of local runs. Use the routes in tools/ci/offload-routes.json; never run on the Mac unless TTE_ALLOW_MAC_E2E-style override is set by the coordinator.
Also: no new builder while another launch is under 5 minutes old (startup peak). Sim: no.

## Progress (2026-11-30)

Built: `pnpm check:pc [--base <ref>]` (tools/ci/check-pc.ts). Submits one unit-lane job (`kind: gate` with the new `checkCommand` in pc-job.ts, rendered on the Mac, so no ctl.py or PC-side change) running `tsc -b`, eslint of changed files and `vitest related --run`; snapshots the working tree (dirty or not) via pc-snapshot; prints the first failing file:line (tsc, eslint, vitest). PC only: exit 94 when not run, 1 on red. Unit tests use a stubbed queue (tests/repo/check-pc.test.ts).

Not yet done (why this stays in-progress):
- No live PC run was made from this worktree; first real run should confirm the job log shape and that `firstFailure` matches real eslint/vitest output.
- Builder briefs (pool:launch text, docs/OPTIMISTIC-CI.md) still say `check:builder` / local runs; switch them to `check:pc` once a live run is green.
- Existing `check:builder` PC path runs the full `gate:commit` on committed trees only; consider routing it to `check:pc`.
- "No new builder while another launch is under 5 minutes old" is not built (coordinator rule, pool-check).

Note (2026-12-01): moved back from in-progress to brainstorm, no commits for 2 days (followups-1201d).

Done: d3c421fee
