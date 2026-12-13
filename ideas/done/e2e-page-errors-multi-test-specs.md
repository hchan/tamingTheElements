---
status: done
added: 2026-12-13
priority: low
---
# Page-error checks in a11y and clash-halo-shot specs

Both multi-test specs collect console and page errors per test (beforeEach `collectErrors`, afterEach `expect(errors).toEqual([])`); their entries are gone from `tests/repo/fixtures/e2e-page-errors.json`. `battle-failures.spec.ts` stays listed: it triggers failures on purpose.
