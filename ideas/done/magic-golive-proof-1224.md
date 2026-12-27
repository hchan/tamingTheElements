---
status: done
priority: high
added: 2026-12-23
sim: no
size: S
blocked-by: magic-m11-flip-1224
---

# magic-golive-proof-1224

Goal: real-game shots of full orbs, a refused press and Freeze; M12 docs touch-ups

Files: one e2e shot spec, a docs/qa image, docs/FUN-DESIGN.md, docs/design/archon-magic.md

Test: the shot spec, via the PC

Acceptance: orbs readable, no overlap

## Progress

- 2026-12-24: the round/match result card no longer counts a Freeze root as a Snag (`src/game/hud/round-result-freeze.test.ts`); the screenshot part is still open.
- 2026-12-25: screenshots of full orbs, the dimmed Element button and a cast Freeze were checked in a real game (readable, no overlaps). With Orbs on, the browser run found the combo counter falling back to its fixed slot beside a lesson card and Help 12 px over its height budget; both fixed (`src/game/hud/combo-anchor-beside-orbs.test.ts`, `tests/e2e/tutorial.spec.ts`, `tests/e2e/help-controls.spec.ts`). Still open: a picture of the refused-press message, and the docs touch-ups.

Outcome (2026-12-27): closed. The refused press is pictured in a real game, `docs/qa/orbs-refused-freeze-1227.png` (a water hero with 1 orb presses Element): "Freeze needs 2 orbs" above the action bar, the slot reads "Needs 2 orbs", and nothing overlaps it. A refused Cleanse with 0 orbs ("Cleanse needs 1 orb") looked the same. Full orbs and a cast Freeze were checked on 2026-12-25. Docs touch-ups: "What is live" in `docs/design/archon-magic.md` and the input row in `docs/ARCHITECTURE.md`.
