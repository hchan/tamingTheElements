---
title: pool:check --claim returned launchable for slugs already done
status: done
added: 2026-11-30
---

# pool:check --claim returned launchable for slugs already done

Three builders were wasted on slugs already shipped (lobby-panel-clipped-last-row-600, online-quick-rematch-unit-test, docs-backtick-idea-paths).

Cause: not reproducible with the done file on main (exit 10 holds even with an untracked brainstorm draft). The gaps were (a) the done file committed on another builder's unmerged branch (queue not yet merged) and (b) a plain non-Merge fix commit `(<slug>)` on main, which doneReason ignored.

Fix: `queuedDoneReason` (unmerged branches holding ideas/done/<slug>.md, claim path only) and `directCommitDone` (plain commit on main, no open idea file) in tools/ci/pool-check.ts, with tests.

## Progress
- DONE slice: both checks and tests
