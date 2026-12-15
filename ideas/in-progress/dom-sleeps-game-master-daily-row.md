---
status: in-progress
priority: medium
added: 2026-12-15
---

# Replace real sleeps in game-master and daily-result-row dom tests

Swap `setTimeout` sleeps for microtask flushes and drop both files from ALLOW_MAIN in tests/repo/dom-no-real-sleeps.test.ts.
