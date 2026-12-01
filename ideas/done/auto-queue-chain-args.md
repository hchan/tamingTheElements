---
status: done
added: 2026-12-01
---

# auto-queue-chain-args

## Problem

parseArgs in tools/ci/auto-queue-chain.ts was private, so its usage-error paths had no test.

## Fix

Export parseArgs (no behaviour change) and test it.

## Test

tests/repo/auto-queue-chain.test.ts, parseArgs block: valid parse, unknown flag, missing value, repeated --skip (accepted, accumulates).
