---
status: in-progress
added: 2026-12-15
sim: no
size: S
priority: medium
---

# training.dom.test.ts: no fixed real sleeps

src/game/app/training.dom.test.ts waited 20-30 ms of real time (flaky under load). Replaced with vi.waitFor on a flag set by the mocked module factory, plus one 0 ms macrotask for the negative assertions. Same pattern still present (only noted): arcade-setup.dom, arcade-versus.dom, results-replay.dom, tour.dom, super-cut-reject.dom, idle-aura-view, idb-save-store tests.
