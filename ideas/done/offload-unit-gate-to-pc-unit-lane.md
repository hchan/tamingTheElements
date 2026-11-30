---
status: done
added: 2026-11-29
---

# Move the vitest part of gate:commit (unit-gate) to the PC unit lane

Owner 2026-11-29: offload heavy work. `gate:commit` and `unit-gate` are Mac-only in tools/ci/offload-routes.json; the PC has an idle `unit` lane
(pc:probe shows lanes short, unit, full).

- Run the vitest projects through the unit lane and keep lint, typecheck, depcruise and build on the Mac; compare results to a Mac run first.
- Check that Node on the PC gives identical golden and replay results before moving golden:record or replay:verify (determinism, docs/DETERMINISM.md).
- Measure and record Mac versus PC wall times in one table; update offload-routes.json and its test only if the PC wins.
