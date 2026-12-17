---
status: done
added: 2026-12-17
priority: high
size: S
sim: no
---

# own-element-fx reduced-motion e2e red (nightly 2026-12-17, sha 8ba063d)

`tests/e2e/own-element-fx.spec.ts:105` (static glow) failed once in the 2.2 h full run; 3 of 3 reruns on the PC short lane pass
(flaky under load, no painter regression: `fillParts` is static at any age in reduced motion).

Cause (inferred, the nightly log kept no assertion text): the spec stepped 25 ticks and read `parts` without re-checking that the
idle hero still stood on its patch; if it left, the effect ends and `parts` reads 0.

Fix: the e2e re-places the hero before the second probe; the contract is pinned in
`src/game/fx/own-element-view.test.ts` (identical Graphics calls at any age per element in reduced motion, different when animated;
the test fails when reduced motion stops freezing `t`).

Result (2026-12-17): fixed on main by 2442b9a64, pinned by src/game/fx/own-element-view.test.ts
