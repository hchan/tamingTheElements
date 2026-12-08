---
status: done
added: 2026-12-02
---

# Smoke SwiftShader test fails instead of skipping

## Problem

The smoke SwiftShader test skipped instead of failing when it could not run, which (inferred) hid a broken browser setup.

## Proposed fix

tests/e2e/smoke.spec.ts: the SwiftShader test now fails instead of skipping.

## Test

The change is in tests/e2e/smoke.spec.ts itself; no separate test added.
