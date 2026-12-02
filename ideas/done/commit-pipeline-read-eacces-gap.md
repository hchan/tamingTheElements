---
status: done
added: 2026-12-02
sim: no
size: S
---

# commit-pipeline `read()` turns EACCES into "missing"

## Problem

`tools/ci/commit-pipeline.ts` (`main`, around line 152): `read` is `try { return readFileSync(...) } catch { return ''; }`. A permission error on a tte-gate status file looks the same as an absent file, so the table shows nothing instead of saying the file is unreadable.

## Proposed fix

Distinguish ENOENT (missing) from other errors (unreadable) and show "unreadable" in the pipeline table for those.

## Test

A fixture status file with mode 000 yields an "unreadable" line; a missing file still yields the missing state.
