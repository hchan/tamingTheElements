---
status: done
added: 2026-12-01
---

# Split tools/ci/redmain-fix.ts

## Problem

`tools/ci/redmain-fix.ts` was 401 lines, mixing the tick orchestration with status file io, the suspect list and the culprit bisect. The pure decision helpers already live in `redmain-fix-logic.ts`; the io helpers were still inline and untested on their own.

## Proposed fix

Move `readRedmainStatus`/`writeRedmainStatus` (with the unreadable-status guard), `suspectsSince` and `bisect` into `tools/ci/redmain-fix-parts.ts`, taking injected `git`/`run` and a `repo` string instead of the full deps. Re-export the status functions from `redmain-fix.ts` so imports and tests stay unchanged. No behaviour change.

## Test

`tests/repo/redmain-fix-parts.test.ts` covers status round trip, missing file, unreadable and wrong-schema (needs-human at the round cap), suspect grouping, and the bisect no-last-green stop. Mutation check: breaking the `@@` parse in `suspectsSince` fails the test (output in `.scratch/split-redmain-fix/mutation.txt`). The existing redmain-fix tests pass unchanged.
