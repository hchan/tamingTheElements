---
status: done
added: 2026-11-28
---

# Split online-quick.ts under the 500-line cap

online-quick.ts was 563 lines. Shipped: pure decisions and helpers moved to online-quick-logic.ts (with tests) and QuickDeps plus browser defaults to online-quick-deps.ts; online-quick.ts keeps the screen state (now about 400 lines) and re-exports QuickDeps, GENERIC_TEXT, restingSec. No behaviour change.
