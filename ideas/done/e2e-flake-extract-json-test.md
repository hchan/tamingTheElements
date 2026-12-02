---
status: done
added: 2026-12-01
---

# Pin extractJson in tools/ci/e2e-flake.ts

## Problem

`extractJson` (tools/ci/e2e-flake.ts) recovers the Playwright JSON report from stdout when the PC router merges list-reporter lines into it. It has three paths (JSON first, a `{` on its own line after noise, no JSON) and no test covers any of them, so a regex change (for example dropping the `m` flag) would silently break flake tallies.

## Proposed fix

Add tests/repo/e2e-flake-extract-json.test.ts covering the three paths. No behaviour change; the function is already exported.

## Test

The new test file itself; mutation check: drop the `/m` flag and the noise case must fail.
