---
status: idea
added: 2026-11-27
priority: medium
---

# Stun: a visible mash-out (from QA r109 #2)

Source: `ideas/done/qa-r109-findings.md` item 2. Shorter stuns already shipped (Arcade `JUGGLE_STUN_STEP` 4, `COMBO_STUN_CAP_TICKS` 72 in `src/core/data/arcade.ts`) and the stun chip shows its timer (`src/game/hud/stun-secs.ts`). Still open: a stunned fighter cannot struggle out, so a Tag is refused ("Can't swap: stunned") and a 3-pip Super cannot fire until the stun runs out.

Idea: a mash-out struggle that shortens the stun (SF-style), shown on the chip. This is a sim design change in `src/core` (stun, input slot, golden replays), so it needs an Opus plan first with balance and golden impact (`gameplay-balance-analyst`), then a Sonnet build.
