---
status: done
added: 2026-12-08
sim: no
size: S
---

# sim-event-bridge: observable no-host guard test

The "does nothing without a host dispatcher" test in `src/game/fx/sim-event-bridge.test.ts` only checks `.not.toThrow()`, so it cannot tell whether the early return on line ~10 ran. Replace with two observable cases: no dispatchEvent with a counting CustomEvent stub (0 constructions), and a dispatchEvent spy with CustomEvent undefined (spy not called). Test only.
