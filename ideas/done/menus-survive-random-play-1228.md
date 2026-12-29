---
status: done
added: 2026-12-28
priority: medium
size: medium
sim: no
class: bug
---

# Leaving or redrawing a menu page keeps the keyboard on something that is there

## Goal

A seeded random walk over the real menus finds what topic by topic reading misses: errors, blank or doubled pages, lost focus, duplicate ids, stuck dialogs, damaged saves and growing listeners or timers.

## Files

- `src/game/app/menu-walk.dom.test.ts`
- `src/game/app/menu-walk-kit.ts`
- `src/game/app/menu-walk-check-kit.ts`
- `src/game/app/lazy-screen.ts`
- `src/game/app/lazy-screen.test.ts`
- `src/ui/screens/key-bindings.ts`
- `src/ui/screens/key-bindings.dom.test.ts`
- `src/ui/screens/pad-bindings-section.ts`
- `src/ui/screens/pad-bindings-section.dom.test.ts`
- `src/ui/tester/panel.ts`
- `src/ui/tester/panel.dom.test.ts`
- `src/ui/tester/install.ts`
- `src/ui/tester/install.dom.test.ts`
- `tests/repo/no-orphan-game-modules.test.ts`
- `ideas/done/menus-survive-random-play-1228.md`

## Acceptance

- Each fix has a test that fails without it.
- The committed walk is a few seeds and takes well under 20 s. A longer hunt is `WALK_SEEDS=15 WALK_STEPS=200` with `WALK_FIRST` to move on; many more seeds in one process run out of memory.

## Outcome

All faults found were lost keyboard focus.

- Leaving a lazy page (Versus, World Tour, Training, Practice, Online) gave the focus to the old page's heading, which then went away: `src/game/app/lazy-screen.test.ts`.
- Moving a key or gamepad capture to another button dropped the focus: `src/ui/screens/key-bindings.dom.test.ts`, `src/ui/screens/pad-bindings-section.dom.test.ts`.
- Closing the tester panel after the page under it was rebuilt dropped the focus: `src/ui/tester/panel.dom.test.ts`. A save edit from the panel also gave the focus to the page behind it (seen while reading that fault): `src/ui/tester/install.dom.test.ts`.

Not covered: a real browser, the fight itself (faked), pointer drags, a real gamepad and the online match beyond its menu page.
