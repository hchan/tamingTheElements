---
status: in-progress
added: 2026-12-20
priority: high
class: process
---
# mq-add: --fix flag, test-tiers auto-resolve, durations sync, stray guard

Four hand fixes seen on 2026-12-19/20: (1) `mq-add.sh` had no `--fix`, so a `--fix` row could not be queued during the freeze; (2) an add/add conflict in tools/ci/test-tiers.json aborted `mq-add-merge-main` with rc=4; (3) a stale `srcTests` in tools/ci/e2e-durations.json failed touched-specs with rc=7 after main moved; (4) the stray-commit guard (exit 79) keyed on the tip's WP id only.

## Files
tools/ci/mq-add.sh, tools/ci/mq-add-merge-main.ts, tools/ci/mq-add-guard.ts

## Plan
- `mq-add.sh --fix <branch>` writes the third `--fix` field the runner (tools/ci/mq-runner.sh, in repo) already parses.
- `mq-add-merge-main.ts` keeps both sides of a test-tiers.json-only conflict (JSON-checked) and runs `e2e:durations --sync-src --write`, committing if changed.
- `strayCommits` treats a commit as own when its tag is the tip's, is named in the tip subject, or is shared by several branch commits.
