---
status: done
priority: medium
added: 2026-12-12
---

# pool:check --next: untested suggestions for all tools dirs

## Problem

`untested <file> [small]` only scanned tools/ci and treated any prose mention in tests/repo as coverage, so pc-gate-status.ts,
pc-gate-nightly.ts, nightly-push-status.ts and every tools/sim, tools/gen, ... file were missed.

## Fix

`untestedToolFiles` (tools/ci/pool-untested.ts, pure) lists every tools/<dir>/*.ts of 40+ lines that no *.test.ts under tests/ or
tools/ imports by its `<dir>/<name>` path; skips tools/assets, record-golden and golden/baseline files. `untestedModules` unions it in.

## Test

tests/repo/pool-untested.test.ts.
