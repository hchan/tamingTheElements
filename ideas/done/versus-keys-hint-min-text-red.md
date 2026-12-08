---
status: done
added: 2026-12-02
---
# versus-keys-hint-min-text-red

## Problem
tests/repo/versus-keys-hint-min-text-css.test.ts fails on main: a rebase conflict resolution in src/game/app/arcade-versus.ts (keysHint) replaced `font-size:max(14px,11px)`, the `rgba(10,10,14,.9)` plate and `border-radius` with `font-size:14px` and `rgba(14,12,32,.92)`.

## Proposed fix
Restore `font-size:max(14px,11px)`, the `rgba(10,10,14,.92)` backing and `border-radius:4px`, keeping the branch's solid backing and padding.

## Test
`corepack pnpm exec vitest run tests/repo/versus-keys-hint-min-text-css.test.ts` and `--project dom src/game/app/arcade-versus.dom.test.ts`.
