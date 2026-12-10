---
status: done
priority: low
added: 2026-12-08
---
# browser-slot: pass the log through acquireAny

acquireAny now hands opts.log to tryAcquire, so stale-lock takeover reasons reach stderr. Test: tests/repo/browser-slot.test.ts.
