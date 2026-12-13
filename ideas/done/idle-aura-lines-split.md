---
status: done
size: S
added: 2026-11-29
---
# Split idleLines

Move per-element line generation out of idleLines in src/game/fx/idle-aura.ts into idle-aura-lines.ts; keep the idleLines signature.

Acceptance: new per-element test; idleLines output unchanged.
No src/core change. PC-only browser runs; no laptop gates.
