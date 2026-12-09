---
status: done
added: 2026-12-08
sim: no
size: S
---

# e2e-route dirty note: assert the message for staged and mixed cases

tests/repo/e2e-route-dirty-note.test.ts only checks `.toBeDefined()` for a staged add. Assert the same message as the modified case, and add a case with a real change plus a `.scratch/` line. Test only; tools/ci/e2e-route.ts is unchanged.
