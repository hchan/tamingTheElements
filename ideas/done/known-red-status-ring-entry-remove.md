---
status: done
added: 2026-11-29
sim: no
size: S
---

# Remove or repoint the known-red entry 'status rings draw, stack and clear'

The status-ring spec passed 3 of 3 (1 PC, 2 Mac) on main 85b0fad59 per branch worktree-agent-ac946907bea328686. The `tools/ci/known-red.json` entry 'status rings draw, stack and clear' points at an already-done idea. After viewsReady is fixed (arena-views-ready-stays-false), rerun once on the PC lane, then remove or repoint the entry.

Files: tools/ci/known-red.json (shared file: one builder only).

Progress: 2026-11-29 known-red.json had only the status-ring entry (help-link, keyboard, picker, online-result entries were already gone); status-ring spec passed 3/3 on the PC (jobs 20261129-152311-short-101a37, 20261129-152810-short-93d766, 20261129-153257-short-5e1ed6); entry removed, entries now [].
