---
status: done
added: 2026-12-02
sim: no
size: S
---

# Dead `.heroFlag` CSS rule

## Problem

`src/ui/styles/main/07-hero-grid.css:155` styles `.heroFlag`, but `git grep heroFlag src` finds no TS that creates the class. The rule is dead weight (checked 2026-12-02).

## Proposed fix

Delete the rule, or wire it where the hero tile should show a flag.

## Test

A tests/repo check that each class in the hero-grid CSS is referenced from TS (or an allow-list), failing on `.heroFlag` today.
