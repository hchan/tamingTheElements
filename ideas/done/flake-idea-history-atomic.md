---
status: done
added: 2026-12-02
---

# Flake-idea history written atomically

## Problem

`tools/ci/flake-idea.ts` wrote `tools/ci/flake-nights.json` (and the filed idea files) with a plain `writeFileSync`. A crash mid-write leaves torn JSON; the next nightly `JSON.parse` fails with a bare SyntaxError and nothing says the history file is the cause, so someone may "fix" it by resetting it and lose the per-spec night counts.

## Proposed fix

Write via temp file in the same directory plus rename (`writeFileAtomic`), and report a torn read on stderr with the path and "history NOT reset" before rethrowing.

## Test

`tests/repo/flake-idea-record-and-file.test.ts`: a write that crashes mid-way leaves the old file whole and no temp file; a torn file prints the stderr message and stays untouched.
