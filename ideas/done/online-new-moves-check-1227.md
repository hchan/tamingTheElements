---
status: done
added: 2026-12-27
priority: high
---

# New fight moves checked in Online play and replays

Orbs, the partner assist, the guard feint and the cast cancel went live in the last week of December 2026. In Online play they have mostly been checked by reading the code. A desync, a lost button press or a doubled effect after a rollback would spoil a real match.

## Acceptance

- Two simulated players over the in-process link, with delay, jitter and loss, use every new move on purpose; their state hashes agree all match long.
- Each new input reaches the other side, or the Online screens and help do not offer it.
- Events from the new moves show and sound once after a rollback, not twice and not zero times.
- A recorded match with the new moves replays to the same final hash.
- Every fault is fixed with a test that fails without the fix, or closed here with a written reason.

## Outcome (2026-12-27)

Online offers Orbs, the guard feint and the cast cancel, with 1 to 3 heroes a side. It does not offer the partner assist: the handshake never sets `yAssist`, the pick screens show no assist label and the Guide says "Team fight vs the computer". The Controls table still lists the G key for Player 1 without naming the mode.

Tests: `src/game/app/online-new-moves.test.ts` (two peers on a bad link, replays), `src/game/app/online-new-moves-press.test.ts` (a tap after a stall, a late event at the match end).

Fixed in `src/game`:

- After a rollback the joiner saw and heard some of its events twice (an event only changed its number within the tick). `src/game/net/play-once.ts` now counts retractions.
- A correction that surfaced events on an update that stepped no tick (tick limit reached on predicted input) showed nothing. `src/game/scenes/arena-online-step.ts`.
- A Guard or spell tap on the update after a stall was lost; only Tag was held over. Same file.

Closed with a reason, not fixed: when the session raises its input delay, the gap ticks carry no command, so a held button is released for one tick and pressed again (a held Guard can then feint or cancel by itself). The cause is `LockstepSession.raiseInputDelay` in `src/core`, which this work did not change; an `it.fails` test in the press test file reproduces it.
