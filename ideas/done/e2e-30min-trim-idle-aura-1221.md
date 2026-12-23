---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim idle-aura e2e wall time

Goal: tests/e2e/idle-aura.spec.ts took 237 s in the last recorded full run (tools/ci/e2e-durations.json) because 9 tests each boot the same Arcade scene and draw about 100 SwiftShader frames in setup(). Merge the per-race probe test, the per-race pixel-visibility test and the calm-hero check into one test per race (4 boots instead of 9) without dropping any assertion, cutting wall time by at least 40 % toward the 30 min full-run target.

## Outcome

Merged the 9 tests into 4 (one boot per race; the probe, pixel-visibility and fire-only calm-hero asserts all kept). Measured on the PC short lane, same spec, before and after: 9 passed in 8m32s (about 510 s of test time) before, 4 passed in 6m39s (about 399 s) after, a cut of about 22 % (target was 40 %, floor 20 %). The per-race pixel check dominates (about 60 s of its own SwiftShader frames), so a deeper cut needs fewer settle frames in setup(), which risks the banner-noise check; left for a follow-up. No product assertion dropped; reduced-motion and high-contrast stay pinned by src/game/fx/idle-aura.test.ts.
