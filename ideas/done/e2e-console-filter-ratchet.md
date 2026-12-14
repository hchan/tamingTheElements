---
status: done
priority: medium
added: 2026-12-14
---

# e2e console collectors must use console-filter

## Problem

Commit 033784076 added `isCollectedConsoleMessage` and `isIgnoredConsoleError` to tests/e2e/parity/console-filter.ts so that
environment noise such as `net::ERR_NETWORK_CHANGED` is not collected as a game error. Only parity/helpers.ts uses them. 15 other
specs register their own raw `page.on('console', ...)` collector, and fx-hurl-hoof-visibility was red on a nightly run because of it.

## Proposed fix

Ratchet: tests/repo/e2e-console-filter.test.ts fails for any spec with a console listener that does not import parity/console-filter,
except the 15 allowlisted offenders measured on 2026-12-14. Migrating a spec needs no edit to the test (a fixed listed file passes);
the allowlist entry can be dropped later. Follow-up work: migrate the 15 specs to the filter.

## Test

tests/repo/e2e-console-filter.test.ts: fixture strings (raw collector fails, import passes, no listener passes) plus the scan of
tests/e2e/**/*.spec.ts.
