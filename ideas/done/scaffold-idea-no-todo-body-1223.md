---
status: done
priority: low
added: 2026-12-23
---

# pool:check --scaffold-idea writes bare TODO bodies that tests/repo/ideas-no-todo-body.test.ts rejects

## Problem

tools/ci/pool-scaffold-idea.ts wrote `TODO` under Problem, Proposed fix and Test, so a raw scaffold failed tests/repo/ideas-no-todo-body.test.ts; two merges were reverted when a stub reached main.

## Proposed fix

Write the `--scaffold-idea` description as the Problem body and a non-TODO placeholder sentence for Proposed fix and Test; drop TODO_WARNING.

## Test

tests/repo/pool-check-scaffold.test.ts: a scaffolded idea has no body line exactly `TODO` and contains the description.

## Outcome

Done: ideaTemplate writes the description and a FILL_IN placeholder. Test: tests/repo/pool-check-scaffold.test.ts.
