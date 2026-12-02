---
status: idea
added: 2026-12-02
sim: no
size: S
---

# gate:fast writes its own log so builder:result needs no hand-made --gate-log

blocked-by: freeze until after 02:00 push

## Problem

tools/ci/builder-result.ts (line 125) rejects `--gate gate:fast` without `--gate-log <path>`, but gate:fast prints to the terminal only. Builders tee the output by hand or write the result file by hand, and a hand-written result can disagree with the real run.

## Proposed fix

Have gate:fast (tools/ci/gate.ts, frozen) write its output to .scratch/gate-fast.log in the worktree; builder:result then defaults `--gate-log` to that file when the gate is gate:fast and the file exists, still erroring otherwise.

## Test

Unit test in the builder-result tests: with .scratch/gate-fast.log present, `--gate gate:fast --exit 0` succeeds without --gate-log; without the file it still exits 2 with the existing error. A gate.ts test checks the log is written on both pass and fail.
