---
status: done
added: 2026-12-20
priority: low
---

# E2E trim, heavy batch 2 (nightly important tier to 15-30 min)

Source: .scratch/e2e-nightly-tier.md (top-25 of the important tier is 73% of its 3655 s; seconds below are the recorded e2e-durations.json estimate, 2026-12-02 snapshot, not re-measured).

Trimmed (no spec deleted; every unique assertion kept):
- `victory-still.spec.ts` (186 s, 27 tests): one hero per distinct path, 27 to 10 tests (victory glimmaw + umbrel close-range quake; KO umbrel + nykra; hyalia win/lose fold; collapse rokcore + plain face fiara; originals curomo victory + sindarosa KO). Per-hero `data-hero` mapping is the manifest, not a code path.
- `status-ring.spec.ts` (217 s): reduced-motion pass keeps only tide-motion (the only test asserting something reduced motion changes); state and tile tests run once. 10 to 5 tests.
- `stage-hazards.spec.ts` (210 s) and `arcade-stage-floors.spec.ts` (96 s): screenshots only when HAZARD_OUT / FLOOR_OUT / SHOT_DIR is set (review flow), assertions (stage, backdrop, marker, live region, trap count) unchanged.

Estimate of saving: about 250-330 s of the 3655 s (estimate). Re-record e2e-durations.json after the next PC full run.
Outcome: pending PC run.

2026-12-21 (owner): full e2e accepted at under 45 min (measured 38.3 min); 30 min is a soft target. Priority lowered to low; resume only if a measured full run exceeds 45 min.

## Outcome

Shipped: 0c8ec76a9.
