---
status: done
class: bug
added: 2026-12-20
priority: medium
---

# mq-add refuses a branch carrying a known-bad stale ancestor

Five queue rows hit rc=21 because the branch carried b27579e66 ("Mutation-audit ranking..."), which adds tools/ci/mutation-audit-rank.ts with no doc reference.

## Files

tools/ci/mq-add-guard.ts, tools/ci/mq-stale-ancestors.txt, tests/repo/mq-add-guard.test.ts

## Outcome

`mq-add-guard.ts guard` now refuses (exit 79) when `main..<branch>` holds a sha listed in `tools/ci/mq-stale-ancestors.txt` (seeded with b27579e66) whose subject slug differs from the tip's. The message says to rebuild by cherry-picking `git log --no-merges main..<branch>` minus that sha onto fresh main. `MQ_ADD_ALLOW_STRAY=1` still skips it. Test: `tests/repo/mq-add-guard.test.ts` ("mq-add stale ancestor refusal"; it failed before the change).
