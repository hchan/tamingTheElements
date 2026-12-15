---
status: done
added: 2026-12-15
priority: medium
---

# tools/ci shared sleep: remaining files

merge-queue.ts and gate-fast-dedupe.ts now import `sleep` from tools/sleep.ts instead of an inline promise delay. The allowlist in tests/repo/tools-ci-no-inline-sleep.test.ts is empty.
