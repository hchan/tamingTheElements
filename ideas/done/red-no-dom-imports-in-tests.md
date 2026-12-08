---
status: done
size: S
added: 2026-11-30
---
# gate:commit red: tests/** DOM-free allowlist

Found failing on current main by running `corepack pnpm exec vitest run tests/repo/no-dom-imports-in-tests.test.ts` (2026-11-30; the 4060 test stage is red, so each is a candidate). Test: `tests/repo/no-dom-imports-in-tests.test.ts` — "imports only allowlisted pure src/game and src/ui modules". Diagnose the cause (read the assertion output), fix the code or the test the right way (never loosen a ratchet without reason, never add to a grandfather list unless the file is genuinely legacy), keep the test green. Files: the test, the offending module/spec. No src/core. No laptop gates; vitest on that test only.
