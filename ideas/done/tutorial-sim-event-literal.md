---
status: done
added: 2026-12-08
sim: no
size: S
---

# Pin the tte:sim-event literal at both ends

`SIM_EVENT` (src/game/app/tutorial.ts) is exported but unused outside it; the sender (src/game/fx/sim-event-bridge.ts) types the same string by hand on purpose. Add a dom test that pins the constant and proves the real bridge dispatches under it with the super detail. Test only, no non-test changes.
