---
status: done
added: 2026-12-12
priority: high
sim: no
---

# Nightly red: arcade-defence spec (touch Guard/Dash part)

Nightly full e2e at 078f5c6 failed `tests/e2e/arcade-defence.spec.ts:160`:
"Arcade Versus: Q guards and E dashes, the touch Guard and Dash buttons too; a guard break is spoken; 0 listeners after".
Error at spec line 188-191 (`#arcadeDash` hover / mouse.down). Phone/touch support was dropped by the owner; check whether the touch part tests removed behaviour.

## Resolution
Root cause (test bug): after the live AI had 40+ ticks the player was frozen/knocked about (frozenRims 1, moved from spawn), so the touch Guard press (KeyQ did reach the window) gave shields 0; the product and touch buttons are fine. Fix: re-place both fighters apart before the 40 live ticks. PC before: 3 failed at line 188 (d53359b). After: 9 passed (3x3) at df2e620, job 20261212-081815-short-e52a4a.
