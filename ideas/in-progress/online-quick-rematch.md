---
status: in-progress
added: 2026-11-18
sim: no (protocol frame, src/core/net, fake service) | size: medium | blocked-by: backend service support for rematch pairing
---

# Online quick match: rematch with the same opponent

Play again currently re-queues, so the next opponent is random. A rematch offer (both press Again, the service pairs the same two) would keep a good game going. Needs a protocol frame for "rematch with my last opponent" (see ONLINE-PROTOCOL.md; the fake service already has `startMatch` for a rematch pair) and a short timeout back to the queue.

## Shipped (client side, no new frame)

`src/game/app/online-rematch.ts` (+ test): pure state machine `idle -> offered | peer-offered -> pairing -> started`, with fallback to `requeue` (reasons: timeout, peer-left, declined, send-failed, pair-timeout), a `RematchTransport` seam (`sendOffer`, `sendWithdraw`) and the player lines ("Play again", "Waiting for your opponent to play again...", "Your opponent wants to play again."). Timeouts are [choice] constants: offer 15 s, pairing 5 s. Tested with a fake transport. Not yet wired into the results screen.

## Blocked on the backend (what the client needs, as evidence of the seam)

- A way to send "rematch with my last opponent" on the open link after RESULT, and a way to withdraw it (the SETUP control path already names REMATCH, ONLINE-PROTOCOL.md 0x31; the relay frame for matchmaking is not final).
- A notification to the first presser that the opponent offered (`peerOffer`), and one when the opponent left or requeued (`peerLeft`; today the relay answers chat with 0x0E when the peer requeued).
- A MATCH_START for the same two players with a new matchId, within the pairing window (5 s assumed).
- Behaviour when only one side offers: the service should leave the offerer free to requeue after the client timeout (15 s assumed), without penalty.
- Then: wire `RematchFlow` into the ended state of `online-quick` (button text "Play again" already used by `quickAgain`).
