---
status: in-progress
priority: medium
added: 2026-12-24
sim: no
size: S
class: visual
---

# board-names-bonus-rewards-1224

Two small fixes. (1) The Board names the sides "Player one/two" in the side key, the concede line, the win line and the power banner, while the end card says "You" and "The computer". (2) World Tour Bonus Stage medal totals are saved but never shown.

Files: `src/game/app/board-lines.ts`, `board-power-banner.ts`, `board-end-card.ts`, `src/game/scenes/board-art.ts`, `src/game/app/bonus-stage-view.ts`, two lines of `tour.ts`.

Test: unit tests beside each file; real-game screenshots from a throwaway spec.

Acceptance: every Board line says You or The computer with correct grammar; the Bonus Stage result card shows and reads out the medal just earned and the totals.
