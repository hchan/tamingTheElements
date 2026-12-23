---
status: done
added: 2026-12-20
priority: low
---

# E2E trim batch 4 (nightly important tier to 15-30 min)

Continues e2e-30min-integ-1220 (batches 1-3, loop-trim, slice 3). Deletions are owner pre-approved. Seconds are ESTIMATES from tools/ci/e2e-durations.json (recorded sec per spec divided by tests), not measurements; the coordinator's PC run is the measurement.

| Spec (recorded sec) | Change | Est. sec saved |
|---|---|---|
| online-result.spec.ts (306) | Deleted "relay chat off" test (dock-hidden check folded into the first test) and the pinned storage-notice banner test (layout/DOM overlap; storage notice stays covered by storage-guards.spec.ts); dropped testInfo screenshot attaches | ~100 |
| arcade-tag.spec.ts (78) | Deleted swap-flash pixel-glint test (180 s timeout, 3 canvas screenshots) and the KO-entrance clipping test (its bounds are asserted by the "stays small" test) | ~25 |
| arcade-pan.spec.ts (51) | Deleted "one fighter at an edge" (subsumed by the far-apart and wall tests) and the `?ff=arenaDemo,arcade` hook test (same pan camera via the same call) | ~14 |
| own-element-fx.spec.ts (51) | Per-race loop cut from 4 to 2 elements (water covered by the heal-pulse test, earth by the reduced-motion test) | ~14 |
| tester-mode.spec.ts (73) | Deleted laptop-viewport God mode checkbox position test (pure layout box check) | ~8 |
| online-p2-action-bar.spec.ts (70) | Dropped two page screenshot writes and console.log; test kept (real P2 flow) | ~2 |

Estimated total: ~160 s off the important tier.

Ledger notes: the deleted layout checks (banner over controls, checkbox in viewport) are pixel-box assertions with no jsdom equivalent, so no dom vitest replacement was written; the data assertions they sat beside stay in the specs. Guard fixtures updated: tests/repo/fixtures/e2e-raw-waits.json expects floors (arcade-pan, arcade-tag, tester-mode, plus first-run-hint and match-end already lowered by the integ branch), e2e-durations.json srcTests resynced and the deleted roster24-shot entry removed.

2026-12-21 (owner): full e2e accepted at under 45 min (measured 38.3 min); 30 min is a soft target. Priority lowered to low; resume only if a measured full run exceeds 45 min.

## Outcome

Shipped: 1ef4674ce.
