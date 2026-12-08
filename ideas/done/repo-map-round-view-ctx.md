---
status: done
added: 2026-12-02
sim: no
size: S
---

# REPO-MAP: mention round-view-ctx.ts

## Problem

`src/game/hud/round-view-ctx.ts` (the `Ctx`, `Banner` and `RoundPrefs` types plus `newCtx`, split out of `round-view.ts`) is not named in the `src/game/hud/` row of docs/REPO-MAP.md. REPO-MAP is a shared file, so the split did not edit it.

## Proposed fix

Append "`round-view-ctx.ts`: the round HUD's `Ctx` state type and `newCtx`" to the `round-announcer.ts` and `round-view.ts` entry in the `src/game/hud/` row.

## Test

`tests/repo` REPO-MAP pin stays green.
