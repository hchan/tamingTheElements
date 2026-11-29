---
status: done
added: 2026-11-29
sim: no
size: S
parent: menu-cleanup
---

# Versus: hide the hero panel until a hero is picked

Slice of [menu-cleanup](../brainstorm/menu-cleanup.md), the last open item of MENU-B (filed as its own slug because `pool:check --claim` refuses `menu-cleanup`: a merge subject on main already names it, code 10).

Goal: on the Versus screen the hero panel is shown next to the picker at all times; show it only once a hero is picked (or collapse it to one line), so the screen has one primary action.

Files: `src/ui/screens/arcade-versus.ts` (and its dom tests `arcade-versus-*.dom.test.ts`); no src/core.

Acceptance: a dom test fails without the change (panel hidden before a pick, visible after); player-facing words unchanged (no Classic, Arcade, ruleset); a headless real-game screenshot of the Versus screen at 1280x720 and 800x600 in `.scratch/`; `pnpm gate:commit` green.

Progress (2026-11-29, done): the Versus hero panel is hidden until the player's first own pick (suggested heroes do not count; a pick through the hidden select does). New `panelAfterPick` option on rosterView (roster-view.ts), set only by arcade-versus.ts, so the Play picker is unchanged. dom test arcade-versus-panel.dom.test.ts fails without it; e2e tests/e2e/versus-panel-collapse.spec.ts. Screenshots in `.scratch/versus-panel/`.
