---
status: done
added: 2026-12-08
sim: no
size: S
---

# arcadeTailSlots direct unit test

`arcadeTailSlots` (src/game/hud/action-bar.ts) is exported and pure but has no direct test. Add tests to `src/game/hud/action-bar-arcade.test.ts` (using `bar()` and `arc()`): Cleanse only without a run, Run active/blocked/ready, `runAway` follows `r.away`. Test-only, one file; action-bar.ts stays read-only.
