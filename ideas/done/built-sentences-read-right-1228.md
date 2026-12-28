---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Sentences the game builds from numbers and names always read correctly

## Why
Text assembled at run time (counts, names, joins) is read out to screen readers and shown to players, and a part that is
fine alone can read wrong inside a sentence.

## What
Find the builders of such sentences in src/ui and src/game, test each with none, one, many and missing values, and fix only
the faults a player can reach.

## Files
- src/ui/screens/roster-view.ts
- src/ui/screens/roster-render.ts
- src/ui/screens/pick-model.ts
- src/ui/screens/roster-side-words.dom.test.ts
- src/ui/screens/roster-view-pick.dom.test.ts

## Outcome
The hero picker's spoken status line (Versus and World Tour) had four faults, all fixed:
- "Next pick goes to You." / "The computer." now read "you" / "the computer" (click a suggested or empty team row).
- "Aim is back on You." now "Aim is back on you." (fill the computer's team).
- "<hero> is already on your team" for the computer's team now says "the computer's team" (aim a computer team of two or
  more, click one hero twice).
- "You is not ready." now "You are not ready." (ready up in two-player, switch "Who plays" to Computer, press Q or pad B).

Test: src/ui/screens/roster-side-words.dom.test.ts (5 of its 10 cases failed before the fix).

Read and left alone: hit, debuff, snag, trap, turn, square, target, tick, win and loss counts, m:ss clocks, the tag, swap,
cleanse and charge lines, Board, Tour, survival, climb and drill sentences, and the lesson lines.
