---
status: idea
added: 2026-12-02
sim: no
size: S
blocked-by: split-round-view-parts
---

# Split Ctx state out of round-view.ts

## Problem

`src/game/hud/round-view.ts` is about 403 lines after split-round-view-parts (not merged yet), still over the preferred size.

## Proposed fix

Extract the `Ctx` state (type plus its construction and reset helpers) into `round-view-ctx.ts` and import it from round-view.ts. Start only after split-round-view-parts is merged.

## Test

Existing HUD round-view tests and the dom project stay green; the size guard passes with round-view.ts under 350 lines; typecheck and depcruise are clean.
