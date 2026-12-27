---
status: done
added: 2026-12-27
priority: medium
size: S
sim: no
class: visual
---

# Versus pick and draw results fit the common desktop sizes

Goal: menus and result screens have mostly been judged at 1280x720. Look at what a player sees at the common desktop sizes
1366x768 and 1920x1080 and fix what a player would notice: cut or overlapping text, a main button off screen, a panel that looks
lost or lopsided, needless scrolling, unreadable text. 1280x720 must not get worse. Finding nothing wrong is a valid result.

Screens: main menu; World Tour hero pick, map and stage card; versus splash; Versus pick (1v1, 2v2, 3v3; against the computer and
two players); match result (win, loss, draw, 3v3); Online lobby start page; Settings; Help; pause menu. High contrast and reduced
motion: match result and stage card at 1366x768 only.

Out of scope (changed on another branch): the World Tour game-over, Challenges and Bonus Stage cards and the 3v3 pick stack height.

## Files

- `ideas/done/screens-at-common-sizes-1227.md`
- `src/game/app/join-in-screen.ts`
- `src/game/app/join-in-screen.dom.test.ts`
- `src/ui/styles/main/15-picker-720p.css`
- `tests/repo/versus-frame-foot-css.test.ts`
- `tests/e2e/picker-bar.spec.ts`
- `tools/ci/e2e-durations.json`

## Acceptance

Each screen listed with its result at both sizes; each fix has a test that fails without it.

## Outcome

Looked at in real-game pictures at 1366x768 and 1920x1080 (and 1280x720 for the changed screens). Three faults fixed:

1. Results: the "Press to join in" box covered the left portrait on a draw. It now sits in the top strip
   (`.scratch/shots/after-result-draw-768.png`).
2. Versus picker at 1920x1080: a "More below" pill showed although everything was on screen
   (`.scratch/shots/after-pick-2v2-ai-1080.png`).
3. Versus picker at 1366x768, 2v2 against the computer: the pad hint line was cut through by the bottom bar
   (`.scratch/shots/after-pick-2v2-ai-768.png`).

Fine at both sizes: main menu, World Tour hero pick, map and stage card (also high contrast and reduced motion), versus splash,
results (win, loss, 3v3, two players), Online start page, Settings, Help (scrolls by design), pause menu.

Left as they are: 3v3 third hero card below the fold at 720 and 768 (stack height, other branch); at 1280x720 the two-player keys
row and the second 2v2 caption line are below the fold, with a true "More below"; minor only: the Online "Back" link sits a few
pixels left of the column, and the World Tour map path runs behind two stage labels.
