---
status: idea
added: 2026-12-13
priority: high
---

# Arcade and hero-facing reds from the 2026-12-13 full run

Run raw-20261213-151921-full-9932fa (sha e7c5d8e): arcade-blast-blocked-shot.spec.ts:13 (the bomb never reported a rock block), arcade-local.spec.ts:87 (toContainText), hero-facing-end-shots.spec.ts:12 (timed out waiting for arena ready).

goal: diagnose each (spec drift, regression or flake; rerun once via the PC router before and after), fix or record. Player-facing words rule applies to any text change.
files: the three tests/e2e specs; src only if a real regression is found
test: the three specs, rerun via the PC router
acceptance: each green on merged main, or recorded in known-red.json with cause and owner
sim: no
