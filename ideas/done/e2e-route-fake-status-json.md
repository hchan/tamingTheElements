---
status: done
added: 2026-12-01
sim: no
size: S
---

# e2e router happy path must not print "sha unknown"

## Problem

The unit tests cover ranOnTail (tests/repo/e2e-run-sha-stamp.test.ts, pc-job-tested-sha.test.ts), but nothing drives the router's happy path with a fake PC status.json, so a regression that prints `sha unknown` on a good run would pass. No e2e-route-tests-tested-sha-red fix exists in ideas/ or on main (checked 2026-12-01).

## Proposed fix

Add a repo test that runs the router's result-printing path against a fake status.json carrying a tested sha, and fails when the output contains "sha unknown". Keep it in tests/repo with injected fakes; no PC.

## Test

The new test itself: green with a sha in status.json, red when the sha field is missing on a happy run.
