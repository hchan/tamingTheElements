---
status: done
added: 2026-12-17
priority: low
---

# Weak tests in src/game: replace `toBeGreaterThan(0)` on deterministic counts with exact values

Four tests (boulder-path-fx, ability-aura.snag-lash, white-noise, rime-urchin-cue) asserted only "more than zero" on counts that are fixed by the code. Each now pins the exact value (9 dashes, 26 lash points, 24000 noise samples at 48 kHz, 2 and 3 cue layers). Each fails under one mutation of the code under test (PATH_GAP, LASH_SEGS, the buffer shift, a dropped cue layer). No production change.
