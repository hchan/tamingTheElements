---
status: done
added: 2026-12-30
sim: no
priority: high
---

# ws conformance: a case was paired with the previous case's queued player

The PC gate failed once in `src/testing/net/ws-int/conformance-ws.int.test.ts`: `queue.pairing` and `queue.disconnect-leaves`,
"timeout waiting for queueState; queued: [matchStart, peerStatus]". The file passed alone.

## Result (2026-12-30)

Cause: each conformance case closes its sockets, but `close` returned before the server had handled it. `queue.join-alone` and
`queue.leave` end with a player still queued; on a starved worker the next case's QUEUE_JOIN arrived first and was paired with that
player, who then disconnected. `afterSend` (frames) did not cover closes.

Fix: `WsConformanceDeps.afterClose`, which the local test uses to wait until the server saw the close and ran its handler. A new test
in the file delays every close by 250 ms: before the fix it fails with the same two messages, after it passes (6 of 6 file runs).

Not a `RelayCore` bug: `handleClose` marks the connection closed first, and a closed one cannot be claimed for a match. A close still
in flight is unknown to any server; the joiner then gets PEER_STATUS. The game's `transport.ts` and `online-client.ts` are not used
by this suite.
