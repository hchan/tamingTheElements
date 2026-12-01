---
status: done
added: 2026-12-01
---

# nightly-push-dry copies pc-runs.jsonl

## Problem

`tools/ci/nightly-push-dry.ts` COPIED omitted `pc-runs.jsonl`, so the push dry run could not see open PC gate reds that the real push checks via `pcGateRedBlockers`.

## Proposed fix

Add `LEDGER_FILE` (from `tools/ci/pc-run-ledger.ts`) to COPIED.

## Test

tests/repo/nightly-push-dry.test.ts: a ledger with an open red at the tested sha makes the dry run report `open PC gate red` and push nothing.
