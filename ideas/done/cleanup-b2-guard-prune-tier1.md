---
status: done
added: 2026-11-30
sim: no
size: S
---

# Cleanup B2: disk guard tier 1 uses worktree:prune, tiers 5/6 drop tte-e2e-build

Tier 1 of tools/ci/disk-guard.sh runs `corepack pnpm worktree:prune --apply --max 25` when tools/dev/worktree-prune.ts exists and exits 0; a missing or failing tool falls back to the old loop. Tiers 5 and 6 also remove `<gitdir>/tte-e2e-build` of finished (tier 5) and merged agent-* (tier 6) worktrees. Never touches ~/claudetmp, ~/.cache/sct-local-ci, uv. Test: tests/repo/disk-guard-prune-tier1.test.ts.

## Progress

Done. Note: worktree-prune.ts on this base has no `--max` flag yet (parseArgs throws on it), so until slice A adds it the call fails and the guard falls back to the loop (logged as `FAILED: worktree:prune`).
