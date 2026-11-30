---
status: idea
size: S
added: 2026-11-30
---
# gate:commit red: stop-agent-pool hook load block

Found failing on current main by running `corepack pnpm exec vitest run tests/repo/stop-agent-pool-hook.test.ts` (2026-11-30; the 4060 test stage is red, so each is a candidate). Test: `tests/repo/stop-agent-pool-hook.test.ts` — "never blocks when load1 >= 28 or battery < 10%". Diagnose the cause (read the assertion output), fix the code or the test the right way (never loosen a ratchet without reason, never add to a grandfather list unless the file is genuinely legacy), keep the test green. Files: the test, the offending module/spec. No src/core. No laptop gates; vitest on that test only.
