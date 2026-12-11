---
status: done
added: 2026-12-02
priority: medium
---

# Tier in run-history/ledger rows; nightly-push honouring important coverage

## Problem

nightly-tier-evidence-coverage made `pushable`/`explainPush` accept `important` e2e coverage. Left open (files were out of scope or frozen):
1. `fromNightly` in tools/ci/pc-run.ts (ledger rows) does not carry `tier`; add it.
2. Check whether nightly-push* reads evidence coverage or its own status `state === 'pass'` and treats a `rest`-only green as pushable; if it uses
   state alone, a rest-tier green would push. Frozen until after the 02:00 push.

## Test

A rest-tier green status is not pushable by nightly-push; ledger rows of a tiered run carry the tier.

## Findings (2026-12-01)

Item 1 done: `fromNightly` (tools/ci/pc-run.ts) sets `tier` (via `tierOf`, absent reads `full`); `unseenText` (tools/ci/pc-run-ledger.ts) prints `e2e-nightly (rest)` for non-full tiers. Item 2 still OPEN (frozen files, read-only check):

- A `rest`-only green WOULD be treated as pushable by nightly-push. `nightVerdict` (tools/ci/nightly-push-history.ts:22-26) uses `state` alone: `pass` -> `green`. `pushRoute` (tools/ci/nightly-push.ts:258-259) returns `clean` for green/known-red; `pushCleanNight` (nightly-push.ts:304) starts from the same verdict; `lastCleanRun` (nightly-push-history.ts:32-41) picks the second-chance sha by `nightVerdict` too. None of them reads `tier`/coverage.
- The ledger projection drops the tier: `project` in tools/ci/nightly-push-source.ts:59-79 builds a NightlyStatus without `tier`, so a ledger-sourced rest-tier run would read as `full` (tierOf default) even if the check existed.
- The evidence check (`pushable`/`explainPush`, tools/ci/evidence.ts:103-111) is only SHADOW in tools/ci/pusher.ts:127-134 ("would refuse", never blocks). So nothing blocks a rest-tier-only push today.
- merge-queue*: no reference to nightly state/tier/evidence-coverage (grep of pushable|explainPush|coverage|tierOf in merge-queue*.ts: no hits).
- Fix to do after the 02:00 push: in `nightVerdict` (or pushRoute) treat `tierOf(s) === 'rest'` pass as `not-run`/not clean; carry `tier` in `project` (nightly-push-source.ts); test: rest-tier green status is not pushable.

- Detection test (2026-12-01): tests/repo/nightly-push-rest-tier.test.ts pins the gap with `it.fails` (pushRoute and secondChancePick accept a rest-tier pass); the fixer turns them into `it`.

- Shipped (2026-12-09): item 2 in commit 77caa23f5. `nightVerdict` returns `not-run` for a rest-tier run, `project` (tools/ci/nightly-push-source.ts) carries `tier`, and tests/repo/nightly-push-rest-tier.test.ts now uses plain `it` (3 pass). Item 1 shipped earlier (see Findings).
