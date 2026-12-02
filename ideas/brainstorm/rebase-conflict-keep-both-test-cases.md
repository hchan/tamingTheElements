---
status: idea
added: 2026-12-02
source: coordinator 0815
sim: no
size: S
---

# Warn when a rebase or merge drops main's test cases

## Problem
A rebase took the branch's whole version of tests/repo/pc-gate-notify-status-problem.test.ts and silently dropped main's `{}` case (restored later).

## Evidence
Dropped case found only afterwards.

## Proposed fix
A repo test or merge-queue-adjacent read-only check that counts `it(`/`test(` cases per test file before and after a merge and warns when main's cases disappear.

## Test
Unit test: a fixture file losing a case is flagged; one gaining cases is not.
