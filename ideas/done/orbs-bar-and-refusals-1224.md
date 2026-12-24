---
status: done
added: 2026-12-24
priority: high
sim: no
size: S
---

# orbs-bar-and-refusals-1224

Goal: close the gaps left by `orbs-prelive-play-check-1224` before Orbs go live: a Cleanse refusal line, refusal lines for
local Player 2, the orb cost in the Element and Cleanse tooltips, the countdown (not the orb need) on a locked box, and
tests that hold with the switch either way. `MAGIC_ENABLED` stays `false`.

Files: src/game/hud/swap-notice.ts, src/game/hud/action-bar.ts, src/game/hud/action-bar-tips.ts,
src/game/scenes/swap-feedback.ts, src/game/scenes/arena-input.ts, src/game/scenes/arena-logic.ts and their tests

Test: a failing-first unit test for each of the four display gaps

Acceptance: real-game screenshots with the switch on looked at; no behaviour change with the switch off

## Outcome

Shipped with `MAGIC_ENABLED` still `false`; nothing changes with the switch off.

- A Cleanse press short of orbs says so ("Cleanse needs 1 orb", or "Cleanse ready in ..." while also locked).
- Local Player 2 gets refusal lines in a match with magic.
- The Element and Cleanse tooltips state the orb cost, read from `MAGIC_SPELLS` and `MAGIC_ORB`.
- A locked box counts down; the orb need shows once it could be cast.
- The src/ui and src/game tests hold with the switch either way. Screenshots with the switch on were looked at.

Left for the go-live change (they fail with the switch on): `tests/repo/arcade-assist-ai-dark.test.ts`,
`tests/repo/dark-flags-ledger.test.ts`, `tests/repo/fun-metrics.test.ts` (2 cases),
`tests/repo/run-match-sim.test.ts`, `tests/repo/tools-sim-fun-report-audit-1218x.test.ts` (3 cases).

Not fixed: a Void hero gets no Element box, so no orb line for Remove (`elementalSlot` in `src/core/sim/view.ts`
returns nothing when the element has no cooldown entry).
