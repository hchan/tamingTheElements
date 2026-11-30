---
status: done
size: S
sim: no
added: 2026-11-30
---

# e2e router: CI env with a PC remote must not silently run on the Mac

`route()` treats any `CI` env as local, so `CI=1 pnpm e2e` with `git config tte.remote` set ran browsers on the Mac.
Refuse (exit 2, clear message) when CI is set and a remote is configured, unless `TTE_ALLOW_MAC_E2E=1`.
The local path with a remote prints `e2e ran on: Mac (CI)` so the machine is never ambiguous.
GitHub Actions has no e2e job and no tte.remote, so it is unaffected.
