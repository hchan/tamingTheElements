---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# Merge queue cheap check waits until load1 < 28

The cheap check in merge:queue (typecheck, depcruise, eslint of changed files) runs even when the Mac is overloaded and adds to the load spike. It should wait (bounded, with a message) until load1 is under 28, the same cap the coordinator loop uses for launching agents, then run. Files: the merge:queue tool under tools/ci, its test with an injectable load reader. Test: with load above 28 it waits, below it runs.
