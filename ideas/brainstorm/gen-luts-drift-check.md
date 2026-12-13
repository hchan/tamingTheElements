---
status: idea
added: 2026-12-12
priority: low
---

# gen-luts: pure renderer and drift test

`tools/gen/gen-luts.ts` has no test of its own; `src/core/math/math.test.ts` checks the values only.

- **Change:** move the text building into `tools/gen/gen-luts-pure.ts` as `renderLutModule(rules): string` (includes the bits check); `gen-luts.ts` stays a thin wrapper. No `src/core` change.
- **Test** (`tests/repo/gen-luts.test.ts`, new): `renderLutModule(fixture)` equals the committed `src/core/math/lut.generated.ts` byte for byte; a fixture with a wrong `bits` value throws `bits mismatch at level N`.
- **Acceptance:** test passes on main; running the generator leaves `git status` clean. Size S, no sim.
