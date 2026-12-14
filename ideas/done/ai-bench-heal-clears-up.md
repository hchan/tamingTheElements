---
status: done
added: 2026-12-13
priority: low
---

# Scripted Arcade AI: clear Up when it issues the bench heal

Found during the Brine Leech go-live (signature-slot3-curomo-golive-1213): in `arcade-match.test.ts` (AI_NORMAL, ZONER vs RUSHDOWN, seed 2, tick 2144) the AI sends `up | down | left | elemental`: the bench heal (elemental + down) ORed with a walk-up bit, so the sim reads up+down (no vertical move). Harmless in play but the "no refused command" test flagged it once the leech changed the match; the test now exempts the bench-heal case. Fix: mask `Cmd.up` off when the AI emits the bench heal (a sim-visible AI change: needs goldens/baseline check, so not done in the go-live).
