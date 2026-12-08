---
status: done
added: 2026-11-30
sim: no
size: S
---

# merge-queue-wait-for-builder-gate

The queue removed a merged worktree while the builder's gate:fast was still running (docs-backtick-path-drift, exit 128). Skip worktree removal while a gate/vitest process has that worktree as cwd, or delay removal by N minutes. Test: pure removal-decision function.
