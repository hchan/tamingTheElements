---
status: done
added: 2026-12-02
---

# Pin stun-meter and element-gems design docs to code

## Problem

docs/design/stun-meter.md and docs/design/element-gems.md state fields and numbers that builders must satisfy; nothing failed when doc or code drifted.

## Proposed fix

Two repo tests read the docs and the code and compare. No doc needed editing (they already agreed; code wins if they ever differ).

## Test

- tests/repo/stun-meter-doc.test.ts: "Interface to satisfy" fields equal `StunMeterReading` fields, in order.
- tests/repo/element-gems-doc.test.ts: 600 ticks, 3 gems, scalePm 2000, hurtbox cap 1500 and the per-element power-up names equal `GEM_BUFF_TICKS`, `GEMS_PER_ROUND`, `GIANT_SCALE_PM`, `GIANT_HURTBOX_CAP_PM`, `GEM_POWERUPS`. The doc has no power-up ids; ids are only checked for element prefix and uniqueness.
- Verified failing on one-field and one-number mutations, then reverted.
