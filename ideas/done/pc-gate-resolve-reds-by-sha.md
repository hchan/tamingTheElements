---
status: done
added: 2026-11-30
size: S
sim: no
---
# A PC-gate green resolves only the reds its sha covers

This is a follow-up from pc-gate-use-regate-priority (merged ca8b1bf7b). `resolveReds` in tools/ci/pc-gate.ts sets `resolvedBy` on every open red gate or gate-fast row whenever any green arrives. A green on an unrelated sha, such as a gate-fast run on an older commit, can therefore hide an open red.

## Change
Resolve only the red rows whose `sha` is an ancestor of the green's sha (or equal to it); use `git merge-base --is-ancestor` through the injected deps.

## Tests
- A green at a descendant sha resolves the red.
- A green at an older or unrelated sha leaves it open.
