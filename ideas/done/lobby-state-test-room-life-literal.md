---
status: done
sim: no
size: S
added: 2026-12-08
---

# lobby-state test: ROOM_LIFE_SEC instead of 600_000

src/game/net/ws/lobby-state.test.ts hard-codes `600_000` (ROOM_LIFE_SEC * 1000) in three places. Replace with a local `LIFE_MS = ROOM_LIFE_SEC * 1000` and pin `LOBBY_AGING_SEC === ROOM_LIFE_SEC * 0.75`.
