---
status: idea
added: 2026-12-02
sim: no
size: S
---

# gate:fast writes its own log; builder:result defaults to it

## Problem

`builder:result` requires `--gate-log <path>` for every gate except skipped (tools/ci/builder-result.ts:125). `gate:fast` writes no log of its own, so builders tee output by hand or write a summary file, and the content varies per builder.

## Proposed fix

Make tools/ci/gate.ts write the combined output of each run to `.scratch/<slug>/gate.log` (slug from the worktree directory name; fall back to `.scratch/gate.log`). In builder-result.ts, when the gate is not skipped and `--gate-log` is absent, default to that file if it exists; the existing "needs --gate-log" error stays when neither exists.

## Test

tests/repo/builder-result-default-log.test.ts: with a fixture `.scratch/gate.log` and no `--gate-log`, builder:result succeeds and embeds the log; without the file it still exits 1 with the existing message. Add a unit test that gate.ts computes and writes the log path.
