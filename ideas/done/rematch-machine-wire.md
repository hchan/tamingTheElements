---
status: done
added: 2026-11-28
priority: low
sim: no
size: S
---

# rematch-machine-wire

**Goal:** Wire the rematch state machine once the backend frame exists.

**Why:** The state machine is not connected; blocked on the backend frame.

**Acceptance:** Client sends and handles the rematch frame; test with a fake transport covers offer, accept, decline and timeout.

## Findings

FINAL backend spec (relay minor, PROTOCOL_VERSION stays 3):
- WELCOME caps bit 2 (value 4) = rematch (bit 0 chat, bit 1 lobby). Cap clear => feature off in the client; with the flag off the relay closes 4001 on 0x28, so never send it then.
- 0x28 REMATCH_OFFER, client to server, 2 bytes: type, offer u8 (1 offer, 0 withdraw). Any other value is a bad-frame close 4001.
- 0x29 REMATCH_NOTICE, server to client, 2 bytes: type, event u8: 0 peer offered, 1 peer withdrew, 2 peer left. Map to RematchFlow inputs peerOffer, peerDeclined, peerLeft. No notice 3: own 15 s / 5 s timeouts end an offer client-side.
- ERROR 0x000F no-rematch, untagged (detail 0, link stays up): not paired with an ended match any more (never played, over 60 s since the match ended, or someone left the pair). A late offer gets 0x000F.
- Pair lasts under 60 s after the match ends; a socket close ends it at once (peer gets notice 2), no grace.
- When both offers stand the relay starts the match immediately: new matchId, MATCH_START to both, slot 0 = whoever offered first. Nothing else is sent. If an accepted offer races the peer queueing, the rematch wins and their queue frame gets 0x0005 busy.
- Limit: 1 REMATCH_OFFER per second per connection (ERROR 9, link stays up); a withdraw inside that second is refused too. Chat lines with the old matchId after both rematched are dropped silently.
- Docs: fix stale SETUP REMATCH text (0x31 row, open question 11) and add section 4c.

**Shipped:** rematch-protocol codec plus RematchWire in online-rematch.ts (caps bit 2, 0x28/0x29, ERROR 0x000F), fake-socket tests, ONLINE-PROTOCOL 4c.
