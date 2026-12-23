---
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# Trim tests/e2e/pseudo3d-hero-effects.spec.ts wall time

Owner's top priority is a full e2e run of 30 min or less. e2e-durations.json records 177 s for 4 tests (may be stale). Baseline on the PC first; if under 60 s or fixed sim time, record numbers and stop. Else merge arcade boots, cut per-frame round trips, keep every behavioural assertion.
