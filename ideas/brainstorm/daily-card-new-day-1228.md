---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A Challenges card left open past midnight offers the new day's Daily Challenge instead of starting the old one

## Goal

The card keeps the day it was drawn on. After midnight (UTC), or a laptop that slept overnight on the card, pressing Daily Challenge fights and records yesterday's challenge; Ladder does the same across a season change. Pressing either should first redraw the card for the current day. A fight that itself crosses midnight keeps counting for the day it started, and its note must not call that day "today".

## Files

- `src/game/app/tour.ts`
- `src/game/app/tour-challenges.ts`
- `src/game/app/daily-best-line.ts`
