---
status: done
added: 2026-12-10
---

# nightly-fix-land: bind evidence, opt-in

Status: done. Priority: medium. Size S, sim no.
Parent: [rearch-evidence-and-single-pusher](../in-progress/rearch-evidence-and-single-pusher.md) ("caller wiring" slice).

`tools/ci/nightly-fix-land.ts` now sets `bindEvidence: d.env.TTE_BIND_EVIDENCE === '1'` on its `PusherDeps`. Default off: nothing changes unless the variable is set.
With it set, a push the evidence ledger refuses is not made and the blockers carry the ledger reasons.
`push-main.ts` and `nightly-push.ts` are untouched.
Tests: `tests/repo/nightly-fix-land.test.ts` ("pushMerged evidence binding opt-in").
