---
status: done
added: 2026-12-02
---

# Unit tests for push-main checkoutProblem

## Problem

`checkoutProblem` in tools/ci/push-main.ts decides whether the main checkout is safe to push from (on `main`, clean tree). Only `runCli` covers it indirectly (tests/repo/push-main.test.ts); the detached-HEAD message, the `git status` failure branch and the whitespace-only porcelain case are never asserted, so dropping a check could go unnoticed.

## Proposed fix

Add tests/repo/push-main-checkout-problem.test.ts that calls the exported pure function with a stubbed `run` (it takes an injected runner, so no real repo is needed) and asserts the exact reason string of each branch.

## Test

Cases: clean main gives undefined; other branch; detached HEAD (symbolic-ref exits non-zero); `git status` exits non-zero; dirty tree; whitespace-only porcelain counts as clean; status is not run after a branch refusal. Mutation: drop the dirty check, the dirty case fails.
