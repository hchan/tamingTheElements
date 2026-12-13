---
status: done
sim: no
size: S
added: 2026-12-08
---

# tools share sleep helper

Replace the inline `new Promise<void>((r) => setTimeout(r, ms))` defaults in tools/ci/browser-slot.ts, pc-probe.ts and ssh-retry.ts with `sleep` from tools/sleep.ts. Behaviour identical; other tools/ci files untouched.
