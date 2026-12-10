---
status: done
added: 2026-12-08
sim: no
size: S
---

# Share one TAU in src/game/fx

`const TAU = Math.PI * 2;` was declared in status-ring.ts, status-ring-slow.ts and trap-paint.ts. Export one TAU (tau.ts, since status-ring.ts imports status-ring-slow.ts and a back import would be a cycle) and import it in all three. The inline `Math.PI * 2` sites stay. Behaviour identical.
