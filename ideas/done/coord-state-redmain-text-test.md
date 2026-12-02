---
status: done
added: 2026-12-02
---

# Unit tests for redmainText (red-main line of coord:show)

## Problem

`redmainText` in tools/ci/coord-state.ts is the coordinator's red-main line. It is only exercised through two `showCoord` cases (needs-human and corrupt file). Direct cases are missing, and reading the code shows two silent-green paths: a parseable JSON with a wrong or missing `schema` (`{}`, `null`, `[]`, schema 2) becomes the empty status and prints `idle rounds 0 (updated age unknown)`, which reads as fine; and a non-terminal state (`fixing`) whose `updatedAt` is days old prints without any stale marker.

## Proposed fix

Add direct tests: red state with a file:line reason shown, missing file (`(none)`, never UNREADABLE), corrupt JSON, unreadable path. Pin the two silent-green paths with `it.fails` tagged `// KNOWN-BUG:redmain-text-silent-green`. Fix later: print `UNREADABLE: schema` for a schema mismatch and `STALE` for an old non-idle state.

## Test

tests/repo/coord-state-redmain-text.test.ts; mutation check: break the `reason` or `UNREADABLE` branch and see a failure.
