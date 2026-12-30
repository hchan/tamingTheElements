---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A fight the opponent's game never started costs no rating

## Goal

When the opponent's game never started (their tab hidden before the arena), the match timed out with no winner and the Online
record counted a draw, which lowers a rating above the assumed 1500.

## Files

- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick-record.idb.test.ts`
- `docs/ONLINE-CLIENT.md`

## Outcome

A forfeit is recorded only when something from the opponent arrived, the rule leaving already follows. A timeout after they were
heard is still a draw. Test: `src/game/app/online-quick-record.idb.test.ts` (real relay rules; 1700 fell to 1692 before the fix).
No browser or live-service run.

Not covered: the late player's own device, when it comes back, hears the other side and may still record its own result.
