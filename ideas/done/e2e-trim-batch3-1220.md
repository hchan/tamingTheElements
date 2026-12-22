---
status: done
added: 2026-12-20
priority: low
---

# E2E trim, batch 3 (nightly important tier to 15-30 min)

Source: .scratch/e2e-nightly-tier.md. Seconds are estimates from the e2e-durations.json 2026-12-02 snapshot, not re-measured. No spec file deleted; every behavioural assertion kept. Screenshots that nothing asserts on (output files only) are the removed work.

- `weather-particles.spec.ts` (76 s): deleted the "pan camera scrolled right" test (menu launch plus a screenshot-only view of the same four-kind emitter assertion the first test makes). Removed-assertion ledger: `kind 1, emitters 3 with camera scrolled right` (covered by the demo test's `emitters: 3` per kind; the camera-follow of emitter spawn is visual only). About 25 s.
- `trap-art.spec.ts` (95 s): dropped 9 screenshot writes and the duplicate `pax` kind-3 case (sindarosa already pins kind 3). About 25 s.
- `hazard-foe-overlap.spec.ts` (64 s): dropped the 2 screenshots per case; the chip/foe overlap and marker-kind assertions stay. About 10 s.
- `sprite-sheets.spec.ts` (122 s): dropped the 2 Morblass screenshots. About 5 s.
- `pseudo3d-hero-effects.spec.ts` (80 s): `shot()` now runs only with SHOT_DIR (about 20 shots per run, 1-2 s each on SwiftShader; assertions never read them). About 25 s.
- `responsive.spec.ts` (79 s): dropped the 3 per-viewport screenshots (9 total). About 10 s.

Not taken: online-result (online flow, keep), arcade-tag, tester-mode, online-p2-action-bar (real flows).

Estimate of saving: about 100 s of the 3655 s tier (estimate). Re-record e2e-durations.json after the next PC full run.
Outcome: pending PC run.

2026-12-21 (owner): full e2e accepted at under 45 min (measured 38.3 min); 30 min is a soft target. Priority lowered to low; resume only if a measured full run exceeds 45 min.

## Outcome

Shipped: f6797c3e0.
