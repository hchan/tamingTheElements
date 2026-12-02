---
status: done
added: 2026-12-02
---

# Repo test bans committed .only and bare .skip

## Problem

A committed `.only` silently disables the rest of a file; a bare `.skip` hides a test.

## Proposed fix

`tests/repo/no-focused-tests.test.ts` scans tracked tests/ and src/ `.ts` files for line-leading `.only(` and bare `.skip(` and lists file:line. Conditional `test.skip(cond, reason)` and `it.fails` pass. One allowlisted entry (oracle-absent placeholder).

## Test

The test itself, plus a detector self-check and an allowlist-staleness check.

## Follow-up

Set `forbidOnly: true` in playwright.config.ts (risk file, not changed here).
