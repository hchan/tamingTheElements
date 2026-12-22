---
status: idea
added: 2026-12-21
priority: high
size: S
sim: no
class: process
---

# Merge queue: reuse one merge worktree across rows

Each merge:queue row does a fresh checkout of about 16,000 files (about 5 min per row); tonight the oldest of 60 rows waited 1016 min. Keep one persistent merge worktree and reset it to main per row (git reset --hard plus clean, never in the main checkout). Test: a fixture queue of two rows reuses the same worktree path and the second row sees no files left over from the first. Acceptance: per-row wall time measured before and after in the runner log.
