---
status: done
added: 2026-12-15
priority: low
---

# Non-empty asserts for three more scanners

blank-target-rel, fake-timers-restored and e2e-swallowed-catch could pass on an empty walk. Each now asserts the scanned file list is non-empty, as no-conflict-markers does.
