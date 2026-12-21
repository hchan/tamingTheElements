---
status: in-progress
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/ability-fx.spec.ts

Owner top priority: a full e2e run of 30 min or less. The spec is 16 tests, 156 s on the PC (job raw-20261221-152940-short-d5b539).
Merging boots saved only 7% (job raw-20261221-153711-short-82a752, reverted). Plan: drop cast-only "no page errors" tests whose
ability has unit/sim coverage and whose race fights in another e2e spec that fails on page errors; tighten the supers' expect.poll.
Goal: cut 20% or more.
