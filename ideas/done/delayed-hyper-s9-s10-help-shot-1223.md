---
status: done
priority: low
added: 2026-12-23
sim: no
class: feature
---

# Delayed hyper S9 Help text and S10 proof screenshot

## Problem

Slices S9 (Help/Guide text) and S10 (real-game proof shot) of docs/design/delayed-hyper.md. Both were already on main: the Guide card
`delayed-hyper` (src/ui/screens/guide-data.ts, dhc-guide-card-dark-1220, listed while DELAYED_HYPER_ENABLED) and the S10 spec and shot
(delayed-hyper-s10-proof-1223). Only the record and a tighter text test were missing.

## Proposed fix

Pin the card's how-to-chain text in the unit test; record both slices done. No new e2e run (the shot already exists and PC work is on hold).

## Test

src/ui/screens/guide-data.test.ts ("lists the Delayed Hyper card ..."): effect must say "press Super again within N s" and "next hero on your team",
cost "1 meter bar", same key as Super, no banned words.

## Outcome

S9: card text lives in src/ui/screens/guide-data.ts (`delayedHyperCard`); test src/ui/screens/guide-data.test.ts. S10: docs/qa/delayed-hyper-team-chain.png
(spec tests/e2e/delayed-hyper-shot.spec.ts). Viewed: Curomo's GLACIER CRASH (WATER) cut-in over an ice-dragon backdrop, a gold "TEAM HYPER"
banner low-centre, the HUD with super meters 22% / 16% and the action bar below. No new shot taken.
