---
status: done
priority: low
added: 2026-12-23
---

# Rescue failed unqueued branches marked rebuild

## Problem

`coord:show --failed` listed about 25 branches classed "rebuild" (rc 21/22, never retried). Most carry work that main already has under another branch name.

## Proposed fix

Triage newest first (run `corepack pnpm -s coord:show --failed`, it takes about 2 minutes), rebuild what is still unmerged and non-sim as its own branch from main.

| branch | WP | verdict |
|---|---|---|
| worktree-agent-ac907ab7a9b2dc6ea | kit-usage-coverage-live-rows-1223, arcade-slot-table-dark-1223 | done-on-main |
| worktree-agent-a3473e3ebcdb28411 | mq-rollback-base-contamination-guard-1223 (+ Gnarlroot flip) | done-on-main / sim-skip |
| worktree-agent-a549b2c418f7119fe | arcade-charge-weekly-full-flag-1223 | done-on-main |
| worktree-agent-a4819c509c89a7ca6 | slo-ahead-ack-sticky-1223 | done-on-main |
| worktree-agent-a4bd6c7ab32d4f630 | arena-restart-rebuild-cost-1223 | done-on-main |
| roll-kindrel-durrok-clean-1223 | roll-kindrel-durrok-per-hero-1223 | sim-skip (src/core, NO-GO dark) |
| worktree-agent-acb4e7ddd968c711a | weekly-rest-shards-same-week-1223 | done-on-main |
| worktree-agent-a8eaa06f4e3e096ab | e2e-boot-http2-1223 | done-on-main |
| worktree-agent-a0e521481e13c597c | e2e-arena-map-pack-lazy-1223 | done-on-main |
| worktree-agent-a009a801c95bd81b6 | signature-slot3-treenoc-flip-1223 | sim-skip (SIM_VERSION 175) |
| worktree-agent-a59d0a688f3b163a3 | e2e-30min-cheaper-boot-1221 | superseded (11 commits on main) |
| worktree-agent-a727b76af33bb583f | e2e-30min-split-online-result-1221 | sim-skip/messy (touches src announcer hook plus e2e, needs PC run) |
| rollback-guard-rebuilt-1222, worktree-agent-a8794be22750a9ad7 | mq-rollback-leak-guard-1222 | done-on-main (rolled-back-merges.ts) |
| worktree-agent-a7097de2a1fe69b9b | trailer-single-source-lint-1222 | done-on-main |
| fix-mq-rebuild-test-timeout-1222 | mq-rebuild-reverted-1222 | rescued: branch rescue-mq-rebuild (reds that reverted it were the 120 s test override, fixed by its 3rd commit) |
| lean-chain-rebuilt-1222 | e2e-lean-preload-1221 | skip (edits tests/e2e/support, no e2e runs allowed) |
| worktree-agent-a5e6b1309e6e0186d | ideas-triage-1222 | skip (90 files, messy) |
| close-four-1220 | close-four-1220 | skip (idea-link edits, stale after 3 days) |
| worktree-agent-add3a42d466db3e25 | e2e-trim-assertion-safeguard-1220 | rescued: branch rescue-assertion-ledger (baseline re-written on current main) |
| worktree-agent-aa6329151317e9b5d | mq-add-already-queued | done-on-main |
| fix-cli-ref-1220b | cli-ref-mutation-rank-1220 | done-on-main |
| worktree-agent-ae5132cdf5d087f87 | coordinator-process-followups-1220 (freeze note) | done-on-main |
| worktree-agent-a1597105691bc9e0f | coordinator-process-followups-1220 (durations partial) | done-on-main |
| worktree-agent-a61924a9146886222 | e2e-30min-trim-arcade-pan-1222 | superseded (main has the arcade-pan page-share trim; needs e2e to verify) |
| worktree-agent-ae5132cdf5d087f87 | see above | |

## Test

Both rescue branches ran typecheck, eslint, the guards-for-files set and their own tests green. Both carry rolled-back content, so mq-add needed `MQ_ADD_ALLOW_ROLLED_BACK_CARRY=1`: each was reverted for a red that the rebuild fixes (test timeout override; stale assertion baseline).

## Outcome

Two branches rescued and queued (rescue-mq-rebuild, rescue-assertion-ledger); the rest are done on main, superseded, sim or skipped for the reasons above. Watch rescue-assertion-ledger: the baseline goes stale again whenever another e2e trim lands first (rerun `tsx tools/ci/e2e-expect-count.ts --write`).
