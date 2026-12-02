---
status: done
added: 2026-12-01
---

# DR chip "DAZE IMMUNE" text overflows the 96 px chip

## Problem

With the second Tornado fixed in the spec (wait out the first daze), the IMMUNE chip is reached. Measured on the PC (job raw-20261202-005029-short-381fbe):
the text box of the `DAZE IMMUNE` chip ends at x=1055 while its published chip rect ends at 1020 (+8 px tolerance = 1028), so it passes the chip by about 27 px.
`DAZE HALF` fits. Chips are a fixed `CHIP_W` = 96 (src/game/hud/status-icons.ts); `hud-status-chips.ts` draws the text unclipped at chip.x + 4.

## Proposed fix

Shrink or abbreviate the label (for example `DAZE IMM` / `IMMUNE` with the word on the glyph) or fit the font to the chip width; keep the 8 px spec tolerance. Then rerun
`pnpm e2e -- tests/e2e/headless-fixed-tick-shots.spec.ts -g "daze HALF"`. Shared file rule: src/game/hud, one agent at a time.

## Test

status-icons.test.ts: every ccDrRaws chip text measures within CHIP_W; the e2e spec passes.
