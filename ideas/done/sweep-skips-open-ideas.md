---
status: done
added: 2026-12-15
sim: no
size: S
priority: medium
---
# Brainstorm-to-done sweep must skip ideas that still list open work

Evidence (reviewer of branch worktree-agent-a24a54db327112ba8, tip 781d95b57 "Sweep merged ideas from brainstorm to done"): the sweep renames `mvc-training-mode-assists` to done by merge history, although its last Progress note says the team hyper row stays hidden until `DELAYED_HYPER_*` is exported through `@core/index`, and the idea has `blocked-by: mvc-variable-assist`. `pool:check --next` then reports it as "done on unmerged branch", so the remaining work is never offered. Other renames in that 187-file diff may be false in the same way.

Goal: the sweep (and `pool:check` done detection) skips an idea whose last Progress note says `Open:` or whose `blocked-by` is not done.
Files: the sweep tool behind pool-check-stale-brainstorm-sweep (tools/ci), its test under tests/repo.
Acceptance: a test with an idea that has an `Open:` note and merged commits stays in brainstorm; the stale sweep branch is then dropped, not merged.
