---
status: done
added: 2026-12-07
sim: no
size: S
priority: medium
---

# pool:check --next: hide frozen-file and owner-decision ideas

## Problem

`pool:check --next` lists candidates that touch frozen files (tools/ci/gate.ts, merge-queue*, nightly-*, coord-tick*, pool-check*, pool-done.ts) or carry `owner-decision: yes`, so the coordinator re-reads them every tick. Ideas whose slug already appears in a merge subject are also listed.

Note: this touches pool-check*, which is frozen, so it waits for the freeze to lift.

## Proposed fix

Mark such candidates `blocked` with the reason, and flag ideas whose slug already appears in a merge subject.

## Test

Candidate parsing unit test: frozen-file, owner-decision and already-merged-slug ideas are reported blocked with a reason.
