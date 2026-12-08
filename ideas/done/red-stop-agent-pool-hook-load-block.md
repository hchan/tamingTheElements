---
status: done
size: S
added: 2026-11-30
---
# gate:commit red: stop-agent-pool hook load block

Found failing on current main by running `corepack pnpm exec vitest run tests/repo/stop-agent-pool-hook.test.ts` (2026-11-30; the 4060 test stage is red, so each is a candidate). Test: `tests/repo/stop-agent-pool-hook.test.ts` — "never blocks when load1 >= 28 or battery < 10%". Diagnose the cause (read the assertion output), fix the code or the test the right way (never loosen a ratchet without reason, never add to a grandfather list unless the file is genuinely legacy), keep the test green. Files: the test, the offending module/spec. No src/core. No laptop gates; vitest on that test only.

Resolution: the hook was right. The 20% battery floor (owner 2026-11-29) makes it exit 0 at 10..20%, so the old assertion "battery 10 blocks" was stale; the test already injected load/battery via TTE_POOL_LOAD/TTE_POOL_BATTERY. Test now asserts 21 blocks and adds a floor test (<=20 does not block, says so once per spell).
