---
status: done
priority: low
added: 2026-12-08
---

# Strict E2E_PORT parsing in browser-slot

`Number(env.E2E_PORT)` turns `abc`, `7946x`, `0x1F00` or `70000` into NaN, hex or out-of-range ports that crash inside `portFree` after the slot locks are taken. Add `parseE2ePort` (plain digits, 1024..65535) in tools/ci/e2e-port.ts, validate in browser-slot before any lock (exit 2), and use it in `e2ePort()`.

Done: `parseE2ePort` added; browser-slot exits 2 before any lock; `e2ePort()` validates.
