---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Room expiry, stale rows and rejoin

Goal: client handling of expired rooms (10 min), stale list rows, and joining a room that just filled. Depends on lobby-03.

Shipped: lobby reducer now ages out stale rows, handles ERROR 7 room-full and busy on join, and rehosts after expiry; encodeRoomJoin/decodeRoomJoin added; fake relay expires rooms and takes ROOM_JOIN.
