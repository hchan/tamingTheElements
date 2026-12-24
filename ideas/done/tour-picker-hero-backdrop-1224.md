---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
---

# tour-picker-hero-backdrop-1224

Goal: the World Tour hero picker wears the same element-themed `hero` splash backdrop as the Versus picker, keyed to the Hero 1 slot's hero, and follows it when that hero changes. Remaining code item of [splash-and-montage-art](../brainstorm/splash-and-montage-art.md). Existing art only.

Files: `src/ui/screens/tour.ts`, `src/ui/screens/hero-select-backdrop.ts`, `src/ui/styles/tour-pick.css`, a dom test.

Test: a dom test that the backdrop follows Hero 1, changes with it, clears when the slot is empty and on leaving the page; it fails on main.

Acceptance: real-game 1280x720 screenshots with a fire and a water lead; text readable, Start visible.

## Outcome (2026-12-24)

Done: the Tour picker wears the `hero` splash group for the Hero 1 slot's hero (`heroSelectBackdrop` in the picker's `sync`; style in `src/ui/styles/tour-pick.css`, plain page in high contrast). Test: `src/ui/screens/tour-pick-backdrop.dom.test.ts`. The same test found that a lead change made before `splash.json` landed wiped the newer art (Versus too); the guard in `hero-select-backdrop.ts` now only undoes a left or cleared screen.

Real-game screenshots at 1280x720 (PC, throwaway spec, job 20261224-131413-short-7a922a, snapshot of 3bca3832f): default Sindarosa lead, Fiara lead (fire art) and Curomo lead (water art) keep text readable and Start tour in view.
