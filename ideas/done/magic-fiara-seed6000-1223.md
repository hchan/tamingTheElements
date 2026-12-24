---
status: done
priority: medium
class: balance
sim: no
size: S
added: 2026-12-23
---

# Fiara magic drop: second seed block

## Problem

The Fiara diagnosis (seed 5000 block, 128 seeds per pair) found magic on drops fiara 5.2 pp and named Ember's cost as the cause. Its Next line asks for a second seed block (seed 6000) before any retune.

## Proposed fix

Measurement only: rerun the same variants at seed 6000 and report per-variant fiara win% and the combined delta.

## Test

None (measurement); results in archon-magic-resource.md.

Outcome: drop confirmed at seed 6000 (fiara -7.6 pp on vs off, combined with seed 5000 -6.4 pp; Ember cost 1000/lock 750 gives -0.7, combined -0.4). Table in ideas/brainstorm/archon-magic-resource.md (Fiara second seed block).
