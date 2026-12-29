---
status: done
added: 2026-12-29
priority: medium
sim: no
---

# The documents alone are enough to pick the project up in January

## Goal

The project is wrapped up on 31 December 2026. A developer new to the codebase can run it, test it, understand its state and
pick it up from the documents. Follows `main-docs-true-at-year-end-1229`, which checked the four first-read documents for false
statements; this adds commands, counts, fresh-clone setup, current-rule-first ordering and a year-end state note.

## Files

- `README.md`
- `docs/ARCHITECTURE.md`, `docs/TESTING.md`, `docs/DETERMINISM.md`, `docs/PARITY.md`, `docs/BRANCHING.md`,
  `docs/OPTIMISTIC-CI.md`, `SECURITY.md` (`docs/BALANCE.md` read only; `docs/QA-REGRESSIONS.md` is generated)

## Outcome

Checked the listed documents against the code. README now has a short state note for the end of 2026, the steps to test from a
fresh clone and what only the owner's machine has. Corrected statements about the per-merge check, the nightly e2e tier, who
pushes, the roster the fun and ability tools play by default, the Online menu entry, the live `withMagic` flag and three fixed
items listed as open in PARITY. `docs/ARCHITECTURE.md` and `SECURITY.md` needed no change.
