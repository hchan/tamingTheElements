---
status: done
added: 2026-11-30
sim: no | size: small
---

# Split the handshake out of online-client.ts

`src/game/net/ws/online-client.ts` is a large file (repo rule: split big files early). Move the socket handshake (open, HELLO, WELCOME,
timeout, gateway notice, error frame) into `online-client-handshake.ts` with no behaviour change; the client keeps its public exports
(`HELLO_TIMEOUT_MS` is re-exported). Not `src/core`.
