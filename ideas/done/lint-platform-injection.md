---
status: done
added: 2026-12-02
---

# tools/ci reads process.platform directly, so tests cannot simulate the Linux PC

## Problem

Many tools/ci files read `process.platform`, so tests cannot simulate the Linux PC without monkey-patching.

## Proposed fix

`tools/ci/platform.ts` exports `currentPlatform()` (`TTE_PLATFORM ?? process.platform`). cpu-slot, gate-cache, gate-pure and pool-battery use it. `tests/lint/no-raw-platform.test.ts` fails on any other raw read outside an allowlist (run-ledger, gate, pc-remote, pc-gate, pc-gate-logic, pc-gate-notify, redmain-fix, nightly-install, check-builder, clean-tree-test: held by other builders; convert and drop from the allowlist).

## Test

The lint test lists offenders; it failed with pool-battery.ts reverted and passes now.
