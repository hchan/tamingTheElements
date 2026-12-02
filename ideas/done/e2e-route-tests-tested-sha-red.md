---
status: done
added: 2026-12-02
---

# e2e-route tests red after tested-sha change

## Problem

The e2e-route repo tests went red after the tested-sha change because the fake PC status.json served no sha, so the sha never reached the ran-on line.

## Proposed fix

tests/repo/e2e-route-testkit.ts now serves a sha in the fake status.json, and the e2e-route queue, short and routed tests were adjusted to expect it.

## Test

tests/repo/pc-job-tested-sha.test.ts and the e2e-route-queue*.test.ts and e2e-route-routed.test.ts files.
