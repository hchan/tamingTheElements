---
status: done
added: 2026-11-30
sim: no
size: small
---

# mq-add status: a never-committed stale branch reads merged, not empty

`gitZeroAheadFacts` (tools/ci/mq-add.ts, from mq-add-minors) treats a tip that is a strict ancestor of main as `merged` (fast-forward case). A branch that never got a commit and is simply behind main is also a strict ancestor, so it reads `merged` instead of `empty`. Tell them apart (for example the reflog or a branch-creation marker, or a `--ff` merge record), or document it in the status file text.
