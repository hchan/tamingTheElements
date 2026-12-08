---
status: done
added: 2026-11-30
sim: no
size: S
---

# worktree-prune: add the `--max N` flag

tools/disk-guard.sh (cleanup B2) calls `worktree:prune --apply --max 25`, but parseArgs in tools/dev/worktree-prune.ts rejects `--max` ("Unknown argument"), so the guard always falls back to its old loop. Add `--max N` (remove at most N worktrees per run) plus a parseArgs test.

Shipped in cleanup-a-prune.
