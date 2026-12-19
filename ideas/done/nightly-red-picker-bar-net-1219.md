---
status: done
added: 2026-12-19
---

# Nightly red: picker-bar page.goto ERR_NETWORK_CHANGED

The nightly e2e on 1a28efb went red only because `tests/e2e/picker-bar.spec.ts:53` failed in `page.goto` with `net::ERR_NETWORK_CHANGED`
(a host network change; a PC rerun x3 passed 39/39). Fix: `isTransientNavError` and `withNavRetry` in `tests/e2e/support/transient-nav.ts`,
wired into the shared `page` fixture in `tests/e2e/support/test.ts` (one retry of `page.goto`); picker-bar.spec.ts now uses that fixture.
Unit test: `tests/repo/e2e-transient-nav.test.ts`.
