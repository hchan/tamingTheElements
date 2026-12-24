---
status: done
priority: low
added: 2026-12-23
---

# Rescue older failed unqueued branches (round 2)

## Problem

Round 1 (rescue-rebuild-branches-1223) triaged the named rebuild-class branches. `coord:show --failed` still lists older rebuild and "other" branches.

## Proposed fix

Triage each not in round 1's table: done-on-main, superseded, sim, edits tests/e2e/support, or real unmerged work; rebuild up to 3 real ones from main.

| branch | WP | verdict |
|---|---|---|
| worktree-agent-ac01ab604af575407 | nightly-precheck-parallel-1223 | rescued: rescue-precheck, one fresh commit (original was rolled back: three tests assumed the old precheck-first order; cancelled job left an orphan ledger start row) |
| worktree-agent-a975bd07858811859 | weekly-rest-slo-misrecord-1223 | rescued: rescue-slo |
| worktree-agent-a56e2f114573638da | pc-gate-status-stale-place-1222 | rescued: rescue-pcgate (merged, 446086b42) |
| worktree-agent-ae564ad7823568103, a2029a07e3351ea53 | e2e-arcade-local-trim-1223, mq-add-precheck-touched-guards-1223, agent-foreground-long-runs-1223 | done-on-main (merge commits and ideas/done exist) |
| worktree-agent-a4b48cc52c8b4d7a6 | builder-brief-idea-move-in-same-commit | done-on-main |
| worktree-agent-a8f43ee331e624728 | e2e-durations-refresh-not-landing-1223 | skip (rewrites tools/ci/e2e-durations.json, restamp; stale) |
| worktree-agent-ad7b4546377f5cc8d | mq-runner-stop-file-1221 | not rescued (3-file merge-queue runner change; not on main, left for a later round) |
| worktree-agent-a18e2a787d816bddc, ae95a3e559ad216c6, a4a8aad621d9a2d8e, a50e18dee8c86903e, a4d16242da3ead946, ad02c0ab08a673eb1, addfb1c01759f6bb1, ac418d7e7bf72c4d7 | e2e trim / lean-preload WPs | skip (edit tests/e2e) |
| worktree-agent-a5d8b8880f241527c, a54035fcf730c95f7 | mvc-super-jump-per-hero-dark-1223, team-hyper-dark-data-1223 | sim-skip |
| coord-eff-rebuilt-1222 | router --retries flag | not rescued (small, left for a later round; check main first) |
| rest of the list | various 1218-1222 | not triaged (older, mostly in-main/superseded per coord:show) |

## Outcome

Three real branches rescued as fresh single commits and queued (rescue-pcgate merged; rescue-precheck needed MQ_ADD_ALLOW_ROLLED_BACK_CARRY=1 because the first version was rolled back, fixed by updating the three order-dependent tests and closing the ledger row by raw id; rescue-slo). mq-runner-stop-file-1221 and coord-eff-rebuilt-1222 are the next candidates.
