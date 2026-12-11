---
status: done
sim: no
size: S
added: 2026-12-08
---

# App tests share memoryStorage

online-chat-report.test.ts and bonus-stage-store.test.ts each hand-write a Map-backed `mem()` storage. Reuse `memoryStorage()` exported by src/game/app/online-quick-kit.ts in both, leaving online-quick-kit.ts untouched.
