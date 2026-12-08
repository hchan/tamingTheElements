---
status: done
added: 2026-12-02
sim: no
size: S
---

# e2e:durations hides a corrupt durations file and --write overwrites it

## Problem

In `tools/ci/e2e-durations.ts` `main()`, the `--from` path reads the existing durations file inside a try/catch (lines 124-129). Any parse error sets `oldD = undefined` with no message. Line 131 then reads the `upperBound` flags from `oldD?.specs`, so they silently become empty, and line 138 skips the diff. With `--write`, lines 149-151 overwrite the file, so the `upperBound` flags are lost without any output. A truncated or conflict-marked file is therefore replaced silently. A missing file (first run) must stay quiet.

## Proposed fix

Separate "missing" (ENOENT, quiet) from "unreadable or unparseable" (stderr line naming the path and the error). With `--write` and an unparseable file, exit 1 with a clear message and leave the bytes alone, unless `--force` is given. The durations path becomes overridable by the `TTE_DURATIONS_PATH` env var so tests use `.scratch/` fixtures.

## Test

`tests/repo/e2e-durations-corrupt.test.ts` runs the tool against a minimal Playwright results fixture: corrupt file plus `--write` exits non-zero and preserves the bytes; `--force` overwrites; a missing file is quiet on stderr and `--write` creates it.
