---
status: done
added: 2026-12-23
priority: low
size: S
sim: no
class: chore
---
# slo:check ahead ack expires on every merge while a push is blocked

The ahead stage counts commits, so every merge grows the count and expires the ack; on 2026-12-23 the coordinator re-acked ahead x318, x331, x361 within an hour for the same blocker. Make an ahead ack hold until origin/main moves or the named blocker clears (still breach at 2 missed push slots), with a repo test in slo-logic.

## Outcome

An ack on the `ahead` stage now stores the origin/main sha and holds while origin/main is unchanged, however far the count grows; it expires when origin/main moves. Other stages keep the count rule, and push-slot stages are separate findings so a 2-missed-slot breach is never hidden. Tests: tests/repo/slo-logic.test.ts (slo ahead ack).
