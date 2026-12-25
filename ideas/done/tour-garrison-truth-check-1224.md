---
status: done
added: 2026-12-24
priority: medium
class: bug
Sim: no
---

# World Tour and garrison screens: every claim true of the game as built

## Problem

The Help, Versus and Online checks each found several false sentences. The World Tour screens (stage list, stage intro,
hero pick, bonus stages, Tour results) and the garrison, hero detail and objectives screens have not had the same check.

## Fix

Compare each sentence, number, key name and label with the code that implements it; fix the wrong ones, each with a
test that fails without the fix.

## Outcome (2026-12-24)

| Claim on screen | Truth | Fix |
| --- | --- | --- |
| Boss splash: "There is no second chance." | A lost Void fight can be retried while continues remain | Said only with 0 continues |
| Void stage card: "Eclipse: no element is favoured" | The Void calls Eclipse weather, which favours void (seen in 6 of 6 headless seeds) | "Eclipse: the Void's hour (scenery only)" |
| Stage cards: "Dawn: the air hour" and the like | No hour changes a fight (`LUMINANCE_SIM_ON` is false) | "(scenery only)" added |
| Hero details: "Capture", "Caputures an opponent" | Players read Snag; it works at 25% health or less, on a hit, and only a won fight keeps the hero | Name "Snag" and a line saying so |
| Hero details: Health, Damage, Heal | A garrison battle divides all three by the save's difficulty (0.66), so they were about 1.5 times low | The battle's numbers |
| Objectives: press the key "to add it to your garrison" | Also needs the shot to hit and the fight to be won | Both conditions named |

Tests: `src/game/app/tour-title-card.test.ts`, `src/game/app/tour-hour.test.ts`, `src/game/app/tour-hour-card.dom.test.ts`,
`src/ui/screens/character-details.test.ts`, `src/ui/screens/character-details-words.test.ts`,
`src/ui/screens/objectives.test.ts`. All seen failing against the old sources.

Pictures (PC, 1280x720, throwaway spec, not committed): `.scratch/shots/` stage1-card.png, stage9-card.png,
boss-splash.png, objectives.png, details-top.png, details-snag.png.

Seen, not changed:

- Steal Health says it heals "the amount of damage done"; the heal is that amount times the healer's heal multiplier
  (`src/core/sim/systems/melee.ts`, text in `src/core/data/abilities-b.ts`).
- The chapter 1 objective reads "level this elemental 0 level(s)" once met (`src/core/rules/objectives.ts`).
- The battle hint says "at 25% health", without "or less" (`src/game/hud/action-bar.ts`).
- "Addtional info" and "Project grows" keep the legacy spelling (KNOWN-BUGS `description-typos`).
- The hero details and race screens are linked from nowhere, and no main menu entry leads to the garrison.
