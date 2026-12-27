---
status: done
added: 2026-12-27
priority: high
---

# Online: a held Guard stays held when the connection slows down

Found by the Online check of the new moves (`online-new-moves-check-1227`).

1. When the connection slows down, `LockstepSession.raiseInputDelay` (`src/core/net/session.ts`) fills the gap ticks with no
   command. A held Guard is released for one tick and pressed again, so it can feint a strike or cancel a cast on its own.
   The `it.fails` test at the end of `src/game/app/online-new-moves-press.test.ts` shows it.
2. To check: with rollback, the Arena may end a match on a predicted end that the other player's late input then undoes.

Done when both have a test that fails without the fix, or the second is shown not to happen.

## Outcome

1. Fixed. A tick added by a raised delay now holds what the tick before it held and the player still holds, never a tag
   (Cleanse and the elemental are held buttons and are kept). No sim change, no SIM_VERSION bump: these are ordinary inputs
   that both players receive. Tests: `src/core/net/session-delay-gap.test.ts` and the Guard case at the end of
   `src/game/app/online-new-moves-press.test.ts`.
2. Shown not to happen. The Arena does end from a predicted tick, but Online is Arcade only, where the deciding KO or clock
   is at least 60 ticks older than the match end and the rollback window is 8, so late input cannot change who won or when.
   Pinned by `src/game/app/online-predicted-end.test.ts`.
