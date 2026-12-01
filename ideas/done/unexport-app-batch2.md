---
status: done
added: 2026-12-01
---

# Drop unused exports in bonus-stage model/store and chat-emote-buttons-model

## Problem

Six exports had no use outside their own file (checked with `git grep -nw` over src, tests, tools): BonusTargetKind, BONUS_EVERY_N_WINS, BONUS_POINTS, BONUS_TIER_SCORE (bonus-stage-model.ts), BonusRewards (bonus-stage-store.ts), ChatEmoteButton (chat-emote-buttons-model.ts).

## Proposed fix

Drop the `export` keyword and keep the declarations. All six compiled with `tsc -b` after the change, so none needed to stay exported.

## Test

Visibility-only change; `pnpm typecheck` and `gate:fast` pass.
