# AI lava/maw/urchin match tests

status: done
added: 2026-12-10
WP id: ai-lava-maw-urchin-match-tests
priority: medium

Match-level tests (a stepped Arcade duel through `ArcadeTactics`, like the shell and gnarl ones) for the dark AI trap rules:
`arcade-lava-match.test.ts`, `arcade-maw-match.test.ts`, `arcade-urchin-match.test.ts` in `src/core/agents/scripted-ai/`.
Each spies the rule function on its module namespace to supply both flags, and asserts that with them on the hero plants
(a trap command within 60 ticks, an own trap live) and with them off it never does. Test-only; no sim changes.
Gap: the sim-side dark flags are not turned on, so the planted trap is the hero's default kind, not the variant.
