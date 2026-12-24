---
status: idea
priority: medium
added: 2026-12-24
sim: no
size: S
---

# tour-picker-hero-backdrop-1224

Goal: the World Tour hero picker wears the same element-themed `hero` splash backdrop as the Versus picker, keyed to the Hero 1 slot's hero, and follows it when that hero changes. Remaining code item of [splash-and-montage-art](splash-and-montage-art.md). Existing art only.

Files: `src/ui/screens/tour.ts`, `src/ui/screens/hero-select-backdrop.ts`, `src/ui/styles/tour-pick.css`, a dom test.

Test: a dom test that the backdrop follows Hero 1, changes with it, clears when the slot is empty and on leaving the page; it fails on main.

Acceptance: real-game 1280x720 screenshots with a fire and a water lead; text readable, Start visible.
