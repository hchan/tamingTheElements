---
status: done
priority: low
added: 2026-12-08
---

# ci-cli numeric flags strict

merge-queue parseArgs (--timeout) and e2e-slowest parseTop (--top) use Number(), accepting 1e3, 0x10, ' 60 ', 1.5. Require /^\d+$/.
