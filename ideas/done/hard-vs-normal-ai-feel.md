---
status: done
added: 2026-11-27
---
# Hard vs Normal AI feel nearly identical (from qa-r65)

In a short idle probe, Hard and Normal kill an idle player in about 26-30 s with the same approach path. The picker "AI level" control is the only thing that changes it; the settings Difficulty option does not drive it, and the picker defaults to Normal.

Design question, no code change. Options for the owner: Hard closes faster or uses supers, or the picker says what each level changes. Balance and sim changes need design approval first.

## Findings (2026-11-28, scoping, no code change)

- Cause is in the knob table, not a bug. `ARCADE_AI_KNOBS` (`src/core/agents/scripted-ai/arcade-ai-knobs.ts`) rows differ in reaction (10+9 vs 4+3 ticks), parry/dodge/guard scales (800-900 vs 1100), combo cap (3 vs 5), dash rate and guard reflex. All of those act only on a seen threat or a confirmed hit. An idle player throws no threats and is never in hitstun until the first hit, so Normal and Hard walk the same path and the same first hit lands; the gap shows only after contact.
- Hard-only offence is gated narrowly: `arcade.ts` ~287 super only on a rooted foe (Hard needs a Snag first), ~300 `stepApart` for overlapped boxes, `arcade-movement.ts` `footsies`/`wallHoldStep` only after the fight goes stale (`ARCADE_AI_STALE_TICKS`). No Hard approach speed-up, no super on a plain stunned or idle foe.
- Fit with the report: idle kill 26-30 s for both is expected from this code. Hard feels different only against an active player (more parries, dodges, tighter reactions, wall pin).
- UI: the picker shows only the labels Easy/Normal/Hard (`arcade-versus.ts` LEVEL_LABELS, line 37); no text says what a level changes. Corrected 2026-12-24: the saved `save.difficulty` does not drive World Tour, whose level per stage comes from the stage table (`tour-model.ts`, `aiLevel`); only the garrison battles read it (`flow-helpers.ts`), which no menu reaches, and Settings no longer offers it. Versus takes the AI level from the pick; its sim `difficulty` follows the Handicap choice, 1 when even (`arcade-setup.ts`). Default pick is Normal.
- Not measured: a fresh Normal-vs-Hard idle timing; the qa-r65 figures are taken as given.

Options, cheapest first:
1. View-only, no sim impact: a hint under the level picker (for example "Hard: faster reactions, more parries and dodges, supers a rooted foe"). Game-layer string plus its picker test.
2. Sim: let Hard use a super on a stunned foe (not only rooted), or a closing dash when the foe is idle. Changes AI commands, so SIM_VERSION bump and a re-record reason; recorded goldens run Normal or unscripted Arcade and balance baselines use aiLevel 3, so likely only the version header moves (planner to confirm).

Follow-ups (max 2):
- Opus planner for option 2 (files: `arcade.ts`, `arcade-ai-knobs.ts`, `version.ts`, an idle-loss test beside `arcade-opening.test.ts` `idleLoss`; golden impact check).
- Builder for option 1 (picker hint), small, game layer only.
