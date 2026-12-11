---
status: done
added: 2026-12-01
---

# Client guard for rematch offer/withdraw 1 s relay gap

## Problem

`REMATCH_OFFER_MIN_GAP_MS` (1 s, relay ERROR 9 on a second offer or withdraw inside it) had no users. Finding: the UI can hit it.
Play again sends the offer; Leave (or the owner leaving the results screen) within 1 s moves 'offered' to 'requeue' and sends a
withdraw at once. The relay rejects it with ERROR 9 and the offer stays standing, so the peer could still pair with a client that
already re-queued (UI and relay desynced). A re-offer cannot happen: `again` is ignored once offered and requeue is terminal.

## Proposed fix

Done: `RematchWire` records the last send time and delays a withdraw inside the gap to the gap's end (via the optional `after`
scheduler passed by `createQuickRematch`), never drops it, so the relay ends in the state the UI shows.

## Test

online-rematch.test.ts: withdraw at 300 ms after the offer is delayed 700 ms and then sent; a withdraw at 1000 ms goes at once.
