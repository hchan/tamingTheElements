---
status: done
added: 2026-12-02
---

# Playwright config forbids test.only

## Problem

A committed `test.only` silently runs one test and skips the rest of the suite.

## Proposed fix

`forbidOnly: true` in every Playwright config.

## Test

tests/repo/playwright-forbid-only.test.ts reads each config and asserts it.
