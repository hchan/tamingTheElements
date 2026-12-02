---
status: idea
added: 2026-12-02
source: coordinator 0815
sim: no
size: S
---

# Read-only precheck of the slug merge:queue derives for a branch chain

## Problem
Coordinator merge chains passed the branch's last commit subject to merge:queue, causing exit 18 (slug already done) and exit 19 (idea still in brainstorm) refusals late in the chain.

## Evidence
Refusals appeared mid-chain, after earlier branches had merged.

## Proposed fix
A read-only precheck script that, given branches, reports the slug merge:queue will derive and the idea's folder on the branch and on main, before any lock is taken.

## Test
Unit test with fixture branches: done slug gives an 18 warning, brainstorm slug gives a 19 warning, clean gives none.
