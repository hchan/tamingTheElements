---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: visual
---
# The list of both players' keys no longer covers a hero when a local two-player fight starts

## Goal

At 1280x720 the key list (`#arcadeKeysHint`, first 8 s after FIGHT!) lies over Player 1's hero. Both players should see their heroes and still be able to read their keys.

## Acceptance

- At 1280x720, 1600x900 and 1920x1080, with and without the first-fight card, the list covers neither hero at their start spots, the partner portraits, the day-phase line, nor either action bar.
- Text stays at least 11px at every Display Size; hidden at 1100px wide or less, as now.
- Before and after pictures from the real game.

## Files

- `src/game/app/arcade-keys-hint.ts`
- `src/game/app/arcade-keys-hint-layout.dom.test.ts`
- `src/ui/styles/main/05-action-bar.css`
- `src/ui/styles/main/10-help-first-run.css`
- `tests/repo/arcade-keys-hint-hidden-css.test.ts`
- `tests/repo/versus-keys-hint-min-text-css.test.ts`
- `tests/e2e/arcade-local.spec.ts`

## Progress

- Found while checking the tips card pictures (tips-card-small-windows-1228).
