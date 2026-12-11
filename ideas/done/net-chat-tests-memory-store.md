---
status: done
added: 2026-12-08
sim: no
size: S
---

# Chat tests use the shared memoryStore

`src/game/net/ws/chat-prefs.test.ts` and `chat-report.test.ts` each define `mem()`, an exact copy of `memoryStore()` in
`src/game/platform/memory-store-kit.ts`. Import the shared helper instead (chat-prefs keeps a tiny wrapper that seeds `CHAT_PREFS_KEY`).

Acceptance: `grep -rn "function mem(" src/game/net` returns nothing; same `it` counts.
