---
status: done
added: 2026-11-12
---

Status (2026-11-27 triage): Help sections and first-run card shipped; remaining: interactive practice dummy, gamepad variants (move list: see 2026-11-28).

# Tutorial and Help

The Help menu entry needs a short interactive tutorial (move, attack, dash, guard, charge, weather, super, tag), a move list per hero and the controls reference.

## Progress (2026-11-13)

Shipped: Help page sections "How to fight" (move, attack, dash, guard, charge, weather, super, tag, trap, element), "The action bar" (live keys for 1-9, 0, -, rebinds show) and "Choosing your heroes" (select, unselect by tile / x button / Delete / drag off / gamepad B, Start waits for a full team), data in `src/ui/screens/help-guide.ts`. First-run "First blood" card in the first battle (`src/game/app/first-run-hint.ts`, flag `tte.firstRunHint` in localStorage, Got it or 15 s fade).

Still open: a real interactive practice dummy (guided steps that react to the player's inputs), a per-hero move list on Help, gamepad/touch variants of the first-run card.

## Follow-up (2026-11-16)

Add: update the tutorial and Help for new abilities as they ship (roster24 included). Size S per release. GPU-suitable: no. Owner-gated: no. No Classic, Arcade, ruleset or Capture wording.

## Progress (2026-11-28)

Per-hero move list now shows each move's name, kind, what it does and a Try tip (`help-hero-moves.ts`, rendered by the Moves panel in `help-moves.ts`). Still open: interactive practice dummy, gamepad variants of the first-run card.

## Shipped (2026-11-28)

Help > Ways to play links Practice (route `tutorial`) and How to fight carries a gamepad note pointing at the Gamepad table. Still open: interactive practice steps on Help itself, gamepad variant of the first-run card.
