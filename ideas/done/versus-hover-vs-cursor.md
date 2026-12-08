---
status: done
added: 2026-11-28
---

# Versus picker: hover vs keyboard/gamepad cursor

## Goal
Check whether pointer hover and the keyboard/gamepad cursor can show two different heroes as "selected" at once in the Versus hero picker; pin the behaviour with a dom test and fix only if they conflict.

## Files
- src/ui/screens/roster-view.ts (`decorateTile`, `refresh`: hover sets `focus`, cursor sets `cursor[]`)
- src/ui/styles/main/06-versus-picker.css, 08-picker-dnd.css (`.vsCursor1` ring), menu-motion.css (`.heroTile:hover` soft glow)
- src/ui/screens/arcade-versus-roster.dom.test.ts (new test)

## Finding
No conflict needing a fix. Hover moves only the preview (`aria-current`, details panel, `focus`); the cursor ring (`.vsCursor1/2`, solid 2px player colour plus a text chip) stays on the cursor tile. The hover glow is a faint gold shadow, and the ring selector (`#arcadePick .vsCursor1`) out-ranks `.heroTile:hover`, so the ring is never overridden. Hover and cursor tiles can differ, but they are two distinct cues (preview versus ring).

## Acceptance
`corepack pnpm exec vitest run --project dom src/ui/screens/arcade-versus-roster.dom.test.ts`, eslint, typecheck.
