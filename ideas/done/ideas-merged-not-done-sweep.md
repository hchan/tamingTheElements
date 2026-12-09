---
status: done
added: 2026-12-02
---

# Sweep ideas merged but not moved to done

## Problem

`pool:check --next` reports ideas whose branches merged to main but whose idea files were never moved to `ideas/done`.

## Proposed fix

Confirm each merge on main with `git log main --grep=<slug>`, then `idea:move <slug> done`.

## Test

`pool:check --next` no longer lists them.
