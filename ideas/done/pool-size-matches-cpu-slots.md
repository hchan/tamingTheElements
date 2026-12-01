---
status: done
added: 2026-12-01
sim: no
size: S
---

# Pool size matches cpu-slots

## Problem

Owner ask 2026-12-01: be more token efficient. The pool is fixed at 15 builders but heavy checks go through `cpu-slot` (`TTE_CPU_SLOTS`, default 2). Measured 2026-12-01: 15 builders on 2 slots left an 11-deep slot queue, so most builders idle waiting while their context and the coordinator's refill turns still cost tokens. Sources: `.claude/rules/coordinator-loop.md` rule 2, `.claude/hooks/stop-agent-pool.sh`, `tools/ci/pool-check.ts`.

## Proposed fix

Cap the pool near 6-8, or derive the target from slot queue depth (for example target = slots + a small buffer, and no launch while the slot queue is deeper than N). Put the number in one module that the rules doc, the Stop hook and `pool:check` all read.

## Test

A tools test for the pool-target function: given slot count and queue depth it returns the expected target, and `pool:check --next` refuses a launch when the queue is over the limit. Fails without the change (target stays 15).
