---
status: done
added: 2026-11-30
priority: medium
sim: no
size: S
---

# PreToolUse Bash hook rejecting bare sleep loops

## Problem

`tests/repo/wait-until.test.ts` only scans tracked instruction files. A builder can still type `until ...; do sleep N; done` into a Bash call (the 2026-11-30 leak) and nothing stops it.

## Fix

A PreToolUse hook on the Bash tool that rejects a command containing a shell `until` or `while` loop whose body sleeps (single or multi line), pointing at `tools/ci/wait-until.sh`. Share the detector regex with the repo test.

## Test

Hook unit test: bare loops (one line, multi-line, while form) are rejected; `sh tools/ci/wait-until.sh ...` and plain `sleep` are allowed.
