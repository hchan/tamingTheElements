---
status: done
added: 2026-12-13
priority: low
---

# ideas-links-scanned-guard

`tests/repo/ideas-links.test.ts` passed vacuously when an ideas subdir was missing. `scan()` now reports missing dirs and the count of files scanned; the test asserts no missing dirs and a count above 0.
