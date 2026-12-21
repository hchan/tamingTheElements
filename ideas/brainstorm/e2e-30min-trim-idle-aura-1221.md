---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim idle-aura e2e wall time

Goal: tests/e2e/idle-aura.spec.ts took 237 s in the last recorded full run (tools/ci/e2e-durations.json) because 9 tests each boot the same Arcade scene and draw about 100 SwiftShader frames in setup(). Merge the per-race probe test, the per-race pixel-visibility test and the calm-hero check into one test per race (4 boots instead of 9) without dropping any assertion, cutting wall time by at least 40 % toward the 30 min full-run target.
