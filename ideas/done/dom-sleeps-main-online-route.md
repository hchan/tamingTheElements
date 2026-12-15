---
status: done
priority: medium
added: 2026-12-15
Sim: no
---

# DOM sleeps: main and online-route

Replace the real `setTimeout` sleeps in `src/game/app/main.dom.test.ts` and `online-route.dom.test.ts` with microtask flushes and drop both from the allowlist in `tests/repo/dom-no-real-sleeps.test.ts`.
