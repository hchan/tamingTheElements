---
status: done
added: 2026-12-01
---

# Drop unused exports in src/game/app batch 8 (join-in, lobby chat, outcome, online chat/link/pick/fail, replay-share)

## Problem

Eight exports in src/game/app have no use outside their own file: JoinInPhase, LobbyAfterPick, OutcomeMode, CHAT_TEXT, QuickLobbyOptions, MSG_PICK, FailurePlan, ShareDecode.

## Proposed fix

Dropped `export` on all eight (declarations kept). Typecheck passed for all, so none needed to keep export.

## Test

Visibility only: `pnpm typecheck` and `gate:fast`.
