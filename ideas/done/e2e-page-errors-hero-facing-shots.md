---
status: done
priority: medium
added: 2026-12-15
---

# Page errors fail the hero-facing shot specs

Wired `collectErrors(page)` into tests/e2e/hero-facing-shots, -action-shots and -end-shots specs (assert no errors at the end of each test) and removed the three from tests/repo/fixtures/e2e-page-errors.json.
