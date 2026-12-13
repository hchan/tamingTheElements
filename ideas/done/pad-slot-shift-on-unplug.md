---
status: done
added: 2026-12-13
priority: medium
---

# Gamepad slot shifts when an earlier pad unplugs

Players were matched to pads by counting connected pads in order, so in local two-player an unplugged P1 pad made P2's pad drive P1.
Fixed: `PadSnapshot.index` plus `createPinnedPad(n)` in `pad-select.ts`; each side stays pinned to the `Gamepad.index` it started with
(match P1/P2 in `arena-input.ts`, picker in `pick-input.ts`). An unassigned side still picks the nth connected pad. A side whose pad is
gone gets no input until that pad returns.
