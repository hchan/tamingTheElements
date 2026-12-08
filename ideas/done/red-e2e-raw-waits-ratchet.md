---
status: done
size: S
added: 2026-11-30
---
# gate:commit red: e2e raw waits ratchet

Found failing on current main by running `corepack pnpm exec vitest run tests/repo/e2e-raw-waits.test.ts` (2026-11-30; the 4060 test stage is red, so each is a candidate). Test: `tests/repo/e2e-raw-waits.test.ts` — "no file has more raw waits than grandfathered". Diagnose the cause (read the assertion output), fix the code or the test the right way (never loosen a ratchet without reason, never add to a grandfather list unless the file is genuinely legacy), keep the test green. Files: the test, the offending module/spec. No src/core. No laptop gates; vitest on that test only.
