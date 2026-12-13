---
status: done
sim: no
size: S
added: 2026-12-08
---
# client-wire-relay-drift

Game code may not import src/core/relay, so the client hand-copies frame codes (wire.ts FrameType, lobby-protocol ROOM_JOIN_TYPE, relay-errors ERR_*). Add src/testing/net/client-wire-drift.test.ts comparing them with core FrameType/ErrorCode, and checking lobby types 0x24-0x27 do not collide. No production changes.
