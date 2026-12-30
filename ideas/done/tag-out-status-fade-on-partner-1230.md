---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---
# Tagging out with a status showed and sounded it ending on the partner

## Goal

A status that goes to the bench with its hero has not ended. No fade, ring or expiry sound should play where the partner
tags in.

## Outcome

The status trackers took a benched hero's missing statuses as expired: the feet ring shrank and embers lifted off where the
partner now stood, with the cleanse sound for a freeze or burn. Both views now drop a benched hero's statuses silently
(`StatusTracker.forget`). Test on the real sim: `src/game/fx/status-fx-view.tag.test.ts`.

## Files

- `src/game/fx/status-fx.ts`
- `src/game/fx/status-fx-view.ts`
- `src/game/fx/status-ring-view.ts`
- `src/game/fx/status-fx-view.tag.test.ts`
