---
status: done
added: 2026-12-01
---

# pc-greens-missed-test-red

## Problem

tests/repo/pc-greens.test.ts "lists a 10:00-14:00 gap as 4 missed daytime hours" returned [9,10,11,12] on a machine where Node's ICU tz is 1 h behind the OS (Vancouver UTC-8 vs UTC-7). The test called greensFrom without an offset, so it used the real OS-minus-Node offset (+60) against Node-local test dates. The tool was right (today's real missedSlots are 10:00-12:00 local); the test was machine-dependent.

## Proposed fix

Inject offset 0 explicitly in the test (greensFrom 7th arg). No tool change.

## Test

The same test, now machine-independent; fails on main here without the change.
