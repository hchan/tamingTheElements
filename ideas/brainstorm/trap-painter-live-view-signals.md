---
status: idea
added: 2026-12-11
sim: yes
size: M
blocked-by: sim hold (night NOT PUSHED); shared file src/core/sim/view.ts
priority: medium
---

# View signals so the dark trap painters can show live moments

The dark trap painters on main draw from static trap state only. They need extra `RenderArcade` fields in src/core/sim/view.ts (precedent: `trapOwner`, `trapLatched`):

- Magma Vent: pool stage (Lavax fireBomb `armAt < 0`) and the eruption moment ([lavax-magma-vent-painter](../done/lavax-magma-vent-painter.md)).
- Ash Maw: bite moment; the trap may vanish the same tick, so the view needs a short hold ([sindarosa-ash-maw-painter](../done/sindarosa-ash-maw-painter.md)).
- Rime Urchin: burst moment and fire-douse signal ([morblass-rime-urchin-painter](../done/morblass-rime-urchin-painter.md)).
- Resonance Chime: ring-2 fire moment ([echo-resonance-chime-painter](../done/echo-resonance-chime-painter.md)).
- Dust Devil and Gnarlroot: per their done painter ideas once merged.

Test: a view test per field (value on the moment tick, zero otherwise); flag-off view identical; SIM_VERSION and golden impact stated in the commit.
