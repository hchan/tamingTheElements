---
status: done
added: 2026-12-15
priority: medium
---

# Non-empty asserts for three more scanners

Added `expect(files.length, 'scan listed no files').toBeGreaterThan(0)` before the hits assertion in no-local-only-save-store, css-selectors-referenced and lint-suppression-reason (tests/repo). Sanity: a glob on a nonexistent extension makes lint-suppression-reason fail.
