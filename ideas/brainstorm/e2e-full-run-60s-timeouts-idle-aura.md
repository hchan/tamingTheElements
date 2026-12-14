---
status: idea
added: 2026-12-13
priority: high
---

# idle-aura.spec.ts:115 hits the 60 s test timeout (4 reds)

In the full run raw-20261213-151921-full-9932fa (sha e7c5d8e) idle-aura.spec.ts:115 failed four times (sindaroa fire, cyclonius air, rokcore earth, curomo water) with `Test timeout of 60000ms exceeded`. hit-feel-capture.spec.ts:16 and fx-hurl-hoof-visibility.spec.ts:14 failed the same way, but their 180 s timeout merge (5ea8038) is newer than that run, so those two are unverified, not known to be fixed.

goal: give idle-aura.spec.ts:115 a timeout that fits its measured duration (same method as e2e-timeouts-hitfeel-hurl), then rerun idle-aura, hit-feel-capture and fx-hurl-hoof-visibility through the PC router.
files: tests/e2e/idle-aura.spec.ts
test: the three specs pass on merged main via the PC router
acceptance: no 60000ms timeout in the rerun; durations recorded
sim: no
