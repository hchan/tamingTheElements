---
status: idea
added: 2026-12-01
---

# PC gate: run all stages after the first failure

sim: no | size: S

## Problem

The PC gate stops at the first failing stage, so a later red (size:check on 2026-12-01) stays hidden until the next run. Detection-latency item.

## Shape
- Run every stage, record each result, report all reds in the status.
- Test that a red early stage still lets later stages run and report.
