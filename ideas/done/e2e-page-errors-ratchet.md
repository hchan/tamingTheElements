---
status: done
added: 2026-12-13
priority: medium
---

# E2E page-error ratchet

55 of 207 specs in tests/e2e never call `collectErrors` or listen for `pageerror`, so a page exception cannot fail them.
`tests/repo/e2e-page-errors.test.ts` now fails on a new uncovered spec and on an allowlisted spec that became covered or was
deleted; the allowlist is `tests/repo/fixtures/e2e-page-errors.json` (55 entries, may only shrink). `support/test.ts` only records
`pageerror` for attachments, so it is not counted as coverage.
