---
status: done
added: 2026-12-13
priority: medium
---

# Four e2e specs check page errors (batch i)

signature-fx, storage-guards, pseudo3d-depth and terrain-chips-water now call `collectErrors(page)` and end each test with
`expect(errors).toEqual([])`. The four entries are removed from `tests/repo/fixtures/e2e-page-errors.json`.
