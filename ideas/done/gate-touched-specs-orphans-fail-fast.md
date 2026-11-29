---
status: done
added: 2026-11-29
sim: no | size: small | blocked-by: none
---

# gate:fast: fail fast, naming the orphan specs

`tests/repo/touched-specs.test.ts` "has few orphans" hit 6 > 5 on main and silently failed the 23:00 precheck, with no hint which specs were the orphans.

Add a fail-fast step to `gate:fast` (see `tools/ci/gate-fast.ts`) that prints the orphan spec names and the limit before the test runs, so the cause is one line instead of a hunt. Acceptance: a test that fails without the message; the message lists each orphan path.

## Done (2026-11-29)

`orphanMessage` in tools/ci/touched-specs.ts names every orphan spec and says to map them in tools/ci/touched-specs.json; the "has few orphans" assertion uses it, and `redBlock` (tools/ci/gate-red.ts, printed by gate:fast and gate) surfaces that line under RED. Tests in tests/repo/touched-specs.test.ts fail without it. Evidence: typecheck, depcruise, eslint, vitest touched-specs 38 passed, gate:commit gave 75 (cpu-slot manual fallback), run by hand: related vitest 12 files 127 passed.
