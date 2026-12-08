---
status: done
added: 2026-12-01
---

# gate:fast poll env lenient spin

## Problem

An invalid TTE_GATE_FAST_POLL_MS made the gate:fast in-flight wait spin.

## Proposed fix

pollMsFromEnv in tools/ci/gate-fast-dedupe.ts parses digits only and a value above 0, else falls back to INFLIGHT_POLL_MS.

## Test

tests/repo/gate-fast-dedupe.test.ts covers the invalid values.

Done: 2026-12-01, pollMsFromEnv in tools/ci/gate-fast-dedupe.ts parses digits only and > 0, else INFLIGHT_POLL_MS.
