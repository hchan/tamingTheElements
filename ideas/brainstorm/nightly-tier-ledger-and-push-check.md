---
status: idea
added: 2026-12-02
---

# Tier in run-history/ledger rows; nightly-push honouring important coverage

## Problem

nightly-tier-evidence-coverage made `pushable`/`explainPush` accept `important` e2e coverage. Left open (files were out of scope or frozen):
1. `fromNightly` in tools/ci/pc-run.ts (ledger rows) does not carry `tier`; add it.
2. Check whether nightly-push* reads evidence coverage or its own status `state === 'pass'` and treats a `rest`-only green as pushable; if it uses
   state alone, a rest-tier green would push. Frozen until after the 02:00 push.

## Test

A rest-tier green status is not pushable by nightly-push; ledger rows of a tiered run carry the tier.
