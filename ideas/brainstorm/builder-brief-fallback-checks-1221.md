---
status: idea
added: 2026-12-21
priority: medium
size: S
sim: no
class: process
---

# Builder briefs name the fallback when gate:fast exits 3 in a worktree

gate:fast exits 3 (skipped in a builder worktree, no-laptop-gates on) and every builder works out its own fallback (typecheck, eslint of changed files, touched tests), some skipping depcruise. Add one command (for example gate:fast --builder-local or a check:builder-lite script) that runs exactly that set and prints a NOT FULL GATE line, and point the brief template at it. Test: the script runs the listed steps on a fixture diff.
