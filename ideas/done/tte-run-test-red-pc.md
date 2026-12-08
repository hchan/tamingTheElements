---
status: done
added: 2026-12-02
---

# tte-run.sh tests time out on the PC gate

## Problem

tools/ci/launchd/tte-run.sh was not portable to dash, so tests/repo/tte-run.test.ts was red on the PC.

## Proposed fix

Make tte-run.sh portable to dash: no `set -m`, use perl setsid.

## Test

Added a case to tests/repo/tte-run.test.ts.

## Closing

Done: merged to main in ba32f4051 (Merge tte-run portable under dash on PC).
