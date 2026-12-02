---
status: done
added: 2026-12-02
---

# loadKnownRed turns a torn known-red.json into an empty list silently

## Problem

`loadKnownRed` catches every error and returns `[]`, so a half-written or corrupt `tools/ci/known-red.json` is indistinguishable from "no known reds". Every recorded red then looks new and nothing says why. A missing file is a legitimate empty case; a present but unparsable file is not.

## Proposed fix

Return `[]` only when the file does not exist. For a present file that fails to parse, throw (or return a result carrying an error) so callers can report it. Callers: nightly-e2e, pc-priority-red, redmain-fix, nightly-fix-attempt, nightly-fix-prep, e2e-reporter.

## Test

`tests/repo/known-red-load.test.ts` holds an `it.fails` tagged `KNOWN-BUG:known-red-torn-json-silent`; flip it to a normal `it` with the fix.
