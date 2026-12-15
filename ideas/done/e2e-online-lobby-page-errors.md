---
status: done
added: 2026-12-15
priority: low
---

# Page-error asserts in the online lobby specs

online-lobby-shots, online-lobby-demo and online-lobby-live collect page errors with `collectErrors(page)` and end each test with `expect(errors).toEqual([])`. Their entries leave tests/repo/fixtures/e2e-page-errors.json (now empty).
