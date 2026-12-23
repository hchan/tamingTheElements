---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: chore
---

# mq-add multi-commit warning: only foreign commits

## Goal
The "carries N commits of its own" warning fired on every builder branch (idea, work, idea-move commits). Warn only about commits that do not belong to the WP (subject has the WP id, or the commit touches only that WP's idea file or tools/ci/e2e-durations.json); list just those.

## Files
tools/ci/mq-add-guard.ts, tests/repo/mq-add-multi-commit-warn.test.ts, tests/repo/mq-add-guard.test.ts

## Outcome
Warning now lists only commits foreign to the WP; tested in tests/repo/mq-add-multi-commit-warn.test.ts (and tests/repo/mq-add-guard.test.ts).
