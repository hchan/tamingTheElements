---
status: done
added: 2026-12-01
---

# T8 D1: push PC blockers read both views

The 02:00 push read PC gate reds from pc-runs.jsonl only. `pcBlockersBothViews` (tools/ci/nightly-push.ts) now takes the union of that
legacy view and the run ledger view (runs.jsonl via nightly-push-source). A blocker seen in one view only is logged as a `push source:` line
and recorded in `PushStatus.readSource`; an unavailable ledger falls back to legacy with `unavailableLine`; `TTE_PUSH_READ_LEGACY=1` is
exactly the old read. `pcGateRedBlockers` gained a per-row `redClass` exemption. Mac rows never block or clear (isPcRow on both views).
Tests: tests/repo/nightly-push-pc-source.test.ts.
