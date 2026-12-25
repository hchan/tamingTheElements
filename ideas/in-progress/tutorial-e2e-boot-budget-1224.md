---
status: in-progress
class: tooling
added: 2026-12-24
priority: medium
sim: no
---

# e2e: tutorial.spec.ts "Skip ... Escape" near the 60 s test limit

## Problem

In the full PC browser run of 2026-12-24 `tests/e2e/tutorial.spec.ts:88` hit "Test timeout of 60000ms exceeded" once and passed on retry. It boots the arena three times inside one 60 s test. Main has since removed a main-thread stall per arena change (e2e-arena-stall-and-touch-leftovers-1224), so measure first. Second, lower priority: `tour-stage-fits-viewport` at 1920x1080 failed once and passed on retry, cause unknown.

## Plan

1. Measure the spec on the PC with repeats and no retries.
2. Only if the test is near the limit: fewer arena boots, without losing an assertion. No raised timeout, no added retries.
3. Read the viewport spec for a race; change it only for a demonstrated cause.
