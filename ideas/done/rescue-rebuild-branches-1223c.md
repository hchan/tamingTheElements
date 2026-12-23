---
status: done
priority: low
added: 2026-12-23
---

# Rescue round 3: mq-runner stop file, router --retries, older 1218-1222 failed rows

## Problem

Failed, unqueued builder branches (rc 8, 21, 22 rows in `coord:show --failed`) still hold work. Round 3 triages the named targets and the older 1218-1222 rows.

## Proposed fix

Rebuild each rescuable branch as one fresh commit by hand (no cherry-pick), skip sim, tests/e2e/support and stale-base branches, mark already-landed ones done.

## Test

Each rebuilt branch carries its own failing-first test; the triage table below is the record.

## Triage table

| Branch | WP | Verdict | Reason |
| --- | --- | --- | --- |
| worktree-agent-ad7b4546377f5cc8d | mq-runner-stop-file-1221 | rebuilt as `rescue-stopfile` | rc 22 (reverted identity) and base 30+ behind; not in main (no `mq-runner-stop.sh`). One hand-applied commit; its test `tests/repo/mq-runner-stop-file.test.ts` fails on old main (3 of 3 red: no `stopRequested`, no stop script) and passes after. |
| coord-eff-rebuilt-1222 | router `--retries` | in main | `--retries` is parsed in `tools/ci/e2e-route-args.ts` (0..3) and sent as `TTE_E2E_RETRIES` by `e2e-route-env.ts`; the branch's 0..2 variant and TESTING.md line add nothing. Dropped. |
| fix-mq-rebuild-test-timeout-1222 | mq-runner-rc8-self-heal-1222 | in main | `tools/ci/mq-rebuild.ts`, `tests/repo/mq-rebuild.test.ts`, `mq-runner-rc8-retry.test.ts` and the done idea exist on main. |
| rollback-guard-rebuilt-1222 | rollback-guard | in main | `tools/ci/rolled-back-merges.ts` exists on main. |
| lean-chain-rebuilt-1222 | lean chain | skip | edits `tests/e2e/support/lean-guard.ts` (e2e support), base 1047 behind. |
| worktree-agent-a50e18dee8c86903e | e2e-lean-preload-1221 | skip | base 1486 behind; its own Outcome says the `?lean=1` flag gained under 10% and nothing uses it. Not worth a rebuild. |
| worktree-agent-addfb1c01759f6bb1 | e2e-workers-4-pc-lane-1220 | in main | `ideas/done/e2e-workers-4-pc-lane-1220.md` is on main and `LANES.full.workers = 4` is in `tools/ci/pc-job.ts`. |
| close-four-1220 | close-four-1220 | skip | stale base (1140 behind); idea front-matter moves only, touches `tests/e2e/idle-aura.spec.ts`. |
| worktree-agent-ad7dded54dc38b600 | ideas-triage-1221 | skip | stale base (1431 behind), 90 files. |
| the remaining 1218-1223 rows | | not triaged | no further rescues spent (cap 3, CPU slots saturated); rows already labelled in-main or superseded by `coord:show --failed` need no work. |

## Outcome

One rescue queued (`rescue-stopfile`, mq-runner-stop-file-1221); the router `--retries` flag is already on main; the other rows are in main or skipped by the rules. The `rescue-stopfile` branch also carried this idea's scaffold, so this branch is stacked on it.
