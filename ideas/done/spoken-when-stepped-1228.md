---
status: done
added: 2026-12-28
priority: high
size: small
sim: no
class: bug
---

# Spoken fight lines wait only while the pause dialog is open, so fights stepped by hand speak again

## Goal

Three browser tests went red on main at `cf53a917de` (round win, tag-in and Charge lines never spoken). Lines were held
back whenever the player hold was on, and a fight stepped by hand (`manual=1`) uses that same hold with no dialog up.

## Files

- `src/game/scenes/Arena.ts`
- `src/game/scenes/arena-paused-lines.dom.test.ts`

## Outcome

`Arena.update` now asks whether the pause dialog is open. Players were not affected: in a real fight that hold is only set
together with the dialog. Test that fails without the change: `src/game/scenes/arena-paused-lines.dom.test.ts`. Browser
proof: the round win, tag-in and Charge specs in `tests/e2e` (arcade-rounds, arcade-tag, arcade-charge).
