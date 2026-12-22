---
status: done
added: 2026-12-20
priority: low
---

# E2E 30 min goal, slice t4: demote screenshot-heavy P1 specs to P2 (e2e-30min-t4-demote-p1-shots-1220)

Owner goal: nightly important tier at most 30 min; P2 visual may be non-blocking. Measured from the 2026-12-20 4-worker run.

| spec | change | est sec saved (estimate, from the 4-worker run, not re-measured) |
|---|---|---|
| hazard-foe-overlap.spec.ts (2 tests, 307 s, 180 s timeouts) | whole file P1 -> P2 in tools/ci/test-tiers.json | about 307 |
| responsive.spec.ts (17 tests, 416 s) | P1 keeps the @smoke widths 800 and 1280 plus the resize test (5 tests); the other 6 widths move to responsive-wide.spec.ts (P2, 12 tests); shared bodies in tests/e2e/support/responsive-viewports.ts | about 300 |
| stage-hazards.spec.ts (809 s) | P1 keeps the fire stage; water, earth, air move to stage-hazards-rest.spec.ts (P2); shared body in tests/e2e/support/stage-hazard-cases.ts | about 600 |
| trap-art.spec.ts | no change needed: the file is already P2 with a P1 override for the World Tour test only | 0 |

Also: touched-specs.json maps the two new specs, e2e-durations.json has estimated rows for them (sec 55 and 150, labelled estimates; re-seed from the next run), the raw-waits expect floors were lowered for the two split files, and stage-hazards.spec.ts left the inline-rAF allowlist (it now uses the shared `frames`).

`importantFiles(loadInputs())`: 92 files / 3235 s (durations sum) before, 91 files / 2956 s after (the P1 durations are estimates, the split files are cheaper than the wall times above because the P1 rows still hold only part of each file).

Not run: e2e (PC only). Do next: confirm the three new P2 files pass on the next nightly.

2026-12-21 (owner): full e2e accepted at under 45 min (measured 38.3 min); 30 min is a soft target. Priority lowered to low; resume only if a measured full run exceeds 45 min.

## Outcome

Shipped: merge 021fc31cf.
