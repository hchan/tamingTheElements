---
status: done
added: 2026-12-18
priority: medium
sim: no
size: S
---

# mq-add runs the builder's own checks and warns on extra commits

## Goal
`mq-add` warns (or refuses) when the branch carries commits beyond the builder's own, and itself runs the own-files check, vitest of the touched tests and eslint of the changed files before enqueueing, instead of trusting the builder's report.

## Why
Extra commits on a branch slipped into the queue. Overlap: `mq-add-wire-guard-and-tsx` covers refusing stray base commits and the failing-open wrapper; this idea only adds the checks mq-add runs itself (own-files, vitest, eslint) and the multi-commit warning wording. Build after or together with it.

## Test
A fixture branch with an extra commit is refused or warned; a branch touching files outside its brief fails the own-files check.

## Files
tools/ci/mq-add.ts (or the guard from mq-add-wire-guard-and-tsx), tests/repo.
