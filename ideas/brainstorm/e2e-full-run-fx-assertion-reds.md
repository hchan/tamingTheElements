---
status: idea
added: 2026-12-13
priority: high
---

# FX and HUD assertion reds from the 2026-12-13 full run

Run raw-20261213-151921-full-9932fa (sha e7c5d8e). Assertion failures (not timeouts, not network): hit-mark-element.spec.ts:55 x4 (toBeLessThan), status-fx.spec.ts:39 x2 and :71 (toEqual), status-dot-hot.spec.ts:39 x2 (toEqual), cc-fx.spec.ts:59 (toBe) and :121 (toBeGreaterThan), procedural-fx-shots.spec.ts:16 (`Cannot read properties of undefined (reading castFx)`), life-readout.spec.ts:39 (toHaveText).

goal: for each spec family read the failure detail from the nightly status/log, say whether it is a spec drift, a product regression or a flake (rerun once through the PC router before and after), and fix or record it. One commit per family; split into S slices if it grows.
files: the listed tests/e2e specs; src only if a real regression is found
test: the same specs, rerun via the PC router
acceptance: each spec green on merged main, or recorded in tools/ci/known-red.json with the cause and a stated owner
sim: no
