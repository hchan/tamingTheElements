---
status: done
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

## Outcome

The Board now says "You" and "The computer" in the side key, the concede and win lines, the power banner and the end card, all from one function (`sideName` and `sideDoes` in `src/game/app/board-lines.ts`). The Board is only played against the computer, so there is no two-person form.

The Bonus Stage result card now says which medal was earned (or that none was) and the running gold, silver and bronze totals. The Continue button is described by those lines, so a screen reader reads them.

Tests: `src/game/app/board-lines.test.ts`, `src/game/app/board-power-banner.test.ts`, `src/game/scenes/board-art.dom.test.ts`, `src/game/app/bonus-stage-view.dom.test.ts`, `src/game/app/tour-full-run.dom.test.ts`.

Real-game screenshots (PC run, gitignored in the builder worktree):

- `.scratch/shots/board-names-bonus/side-key-1024x768.png`
- `.scratch/shots/board-names-bonus/banner-computer-1024x768.png`
- `.scratch/shots/board-names-bonus/banner-you-1280x720.png`
- `.scratch/shots/board-names-bonus/end-card-1024x768.png`
- `.scratch/shots/board-names-bonus/bonus-result-1280x720.png`

The PC run had 8 of 8 passing, but it included the uncommitted throwaway screenshot spec, so the router did not count it as proof for the commit (exit 99).
