---
status: done
added: 2026-11-30
sim: no
size: S
---

# disk-guard tier 1: log why a worktree is skipped

Tier 1 in `tools/ci/disk-guard.sh` skips a merged worktree silently when `idle`, `busy` or `clean` fails. The 2026-11-30 flake (see `ideas/done/disk-guard-prune-tier1-flake-mmin.md`) took a `bash -x` replay to diagnose. Print one `skip <reason>: <path>` line per skipped merged worktree (not idle, busy, dirty) and pin it in the disk-guard tests.
