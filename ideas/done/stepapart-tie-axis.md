---
status: done
added: 2026-11-15
---

# Step-apart tie axis

When the centres tie on x (for example both at x=0), stepApart picks the away bit by a fixed rule (Cmd.right at x=0). Document it or make it deterministic by entity id, and keep the right-wall mirror test.

## What shipped

The tie rule was already documented on `stepApart` (equal centres go right/down); step-apart.test.ts now pins it, including the right-wall mirror and argument-order symmetry. No sim change.
