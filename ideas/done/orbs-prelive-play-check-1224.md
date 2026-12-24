---
status: done
added: 2026-12-24
priority: high
class: visual
sim: no
size: M
---

# orbs-prelive-play-check-1224

Goal: play Orbs in the real game with `MAGIC_ENABLED` on (throwaway local branch) and fix display bugs before go-live

Files: a throwaway Playwright spec (not committed to the hand-over branch) and the display files the findings point to

Test: each fix has a test that fails without it

Acceptance: real-game 1280x720 shots looked at; no overlap between the orbs and other HUD parts; the switch stays off; `magic-golive-proof-1224` stays open for after go-live

## Outcome

Played Orbs with the switch on (throwaway local branch; `MAGIC_ENABLED` stays `false` here), 1280x720 on the PC. Real-game shot: docs/qa/orbs-prelive-tip-over-stun-1224.png

Fixed:
- The filling orb was a shrunken circle, so a nearly full one read as full beside "0 orbs": now a pie slice (`src/game/hud/magic-orbs-view.test.ts`).
- Help, "How to fight": the Cleanse lesson still said about ten seconds; it now gives the orb cost and the 2 s from the spell data (`src/ui/screens/help-magic.dom.test.ts`).
- Help, Magic table: columns were headed Action and Input (`src/ui/screens/help-magic.dom.test.ts`).
- The "Rooted: can't run" / "Stunned" line drew over the action-box tooltip (`src/game/hud/action-bar-view.test.ts`).

Left (not fixed):
- A Cleanse press short of orbs has no refusal line (the box says "Needs 1 orb"); local Player 2 gets no refusal lines at all.
- Element and Cleanse tooltips do not give the orb cost.
- Locked and short of orbs, the box shows "Needs N orbs" instead of the countdown.
- Big damage numbers cross the orbs for a moment.
- "Healed." repeats in the spoken history (cause not checked).
- At go-live, tests that assume the switch is off need updating: `guide-data.test.ts`, `help-controls-more.test.ts`, `help-controls.test.ts` (only `src/ui/screens` and `src/game/hud` were run with it on).

`magic-golive-proof-1224` stays open for after go-live.
