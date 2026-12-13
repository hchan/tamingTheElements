---
status: done
added: 2026-12-13
priority: medium
---
# e2e raw waits batch 6

Replaced the raw `page.waitForFunction(ARENA_READY)` in roster24-shot, round-end-panel, round-result-real-fight and slot-tooltip specs with `waitForArena`; ratchet counts lowered to 0.
