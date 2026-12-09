---
status: done
added: 2026-12-08
sim: no
size: S
---

# e2e-free-port-support-a

Six e2e specs each define the same ~11-line `freePort(): Promise<number>` (net createServer on 127.0.0.1 port 0). Move it into `tests/e2e/support/free-port.ts` (next to support/wait-up.ts), switch `online-quick` and `online-lobby-live` to import it, drop their local copies and unused `createServer` import. The other four specs are `e2e-free-port-support-b`.

Checks: typecheck, eslint on changed files. No e2e run (nightly).
