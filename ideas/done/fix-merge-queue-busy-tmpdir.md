---
status: done
priority: high
added: 2026-12-08
---

merge-queue-busy.test.ts used os.tmpdir(), tripping the no-tmpdir guard; it now uses .scratch.
