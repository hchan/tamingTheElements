---
status: done
added: 2026-12-23
priority: low
---

# Scripted AI as Pax (melee) never damages an idle player in 3000 ticks

Found while moving the tester-mode "God mode off, idle player gets hurt" e2e assertion to a unit test
(src/core/agents/scripted-ai/idle-player-hurt.test.ts). Measured: ScriptedAI profiled pax vs idle fiara and pax vs idle pax,
seeds 1-4, level 1, xp 1: the player's hp stays at its start for the whole 3000 ticks. Sindarosa and Curomo do hurt it.

## Proposed fix

Check whether the melee profile approaches and strikes at level 1 (or whether the strike never lands); if it is a real AI gap,
fix it in a sim-free agent change and add `pax` to the pair list of the test above.

## Test

Add `['fiara', 'pax']` to the table in idle-player-hurt.test.ts; it must pass.

## Progress (2026-12-23, diagnosis only, fix not committed)

Cause: Pax's slot 0 is `adrenaline` (kind `buff`, src/core/data/abilities-b.ts:114), so `attackAbilityOf` (src/core/agents/scripted-ai/index.ts:48)
maps the primary to type `other`, and `chooseMovement` (src/core/agents/scripted-ai/movement.ts:52) returns `'none'` for it: the legacy doMovement
only handles Range and Melee primaries. The Pax AI therefore never moves; its secondary ground-shock (explosion reach, w/2) only fires if the
player walks into reach. An idle player 3000 ticks away is never hit (fiara hp 143 stays 143, seed 1).

Tried fix (agent code only): in `chooseMovement`, `if (c.selfMelee) return 'towards';` before `return 'none'`. The new pax row then passes, but it changes
the Pax command stream, so 3 pinned digests fail: agent-snapshot.test.ts (2 tests) and arcade-moth.test.ts:110 (`3064167781` became `1487134934`).
Any golden or balance baseline with a ScriptedAI Pax would move too, so per the WP the fix was not committed. Needs a decision: replicate the legacy
immobile Pax (record in docs/legacy/KNOWN-BUGS.md with an `it.fails`) or fix on purpose with re-pinned digests and re-recorded baselines.

## Outcome

Recorded as a legacy behaviour, not fixed: KNOWN-BUGS row `ai-buff-primary-immobile` in docs/legacy/KNOWN-BUGS.md, pinned by the `it.fails` in
`src/core/agents/scripted-ai/idle-player-hurt.test.ts` (`// KNOWN-BUG:ai-buff-primary-immobile`). No deliberate fix is planned, because players do not
meet it: measured on 2026-12-27 with the current rules (`rulesetArcade`), Pax against an idle Fiara for 3000 ticks, AI levels 0, 1 and 2,
seeds 1 and 2, first hurts the player between tick 93 and tick 926 in all six runs. Only the old rules leave Pax standing.
