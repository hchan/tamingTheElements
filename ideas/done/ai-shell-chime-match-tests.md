---
status: done
priority: low
added: 2026-12-10
---

# Match-level flag-on tests for the dark Shell and Chime AI rules

Stepped-match tests for `shellPlantWanted` (arcade-shell.ts) and `chimeEscape` (arcade-chime.ts), both dark. `ArcadeTactics` has no constructor seam for them (module-constant defaults), so the tests `vi.mock` the two modules to force the flag on for the call `arcade.ts` / `arcade-movement.ts` makes, with a flag-off control in the same file. Shell: Rokcore issues `Cmd.trap` against a shooting Lavax only with the rule on. Chime: with the sim's own chime seam planting an Echo chime and ring 1 done, the foe's AI issues `Cmd.right` (out of ring 2) only with the rule on. Tests: arcade-shell-match.test.ts, arcade-chime-match.test.ts. No src change. Gap left: a real flag path (ScriptedAI to ArcadeTactics) does not exist, and the default `step()` runs the sim chime and shell flags off, so the chime test plants and rings through `castTrap`/`stepTraps` directly.
