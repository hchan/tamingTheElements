---
status: done
added: 2026-11-30
---
# Tick probes the PC first

Coordinator tick rule 1 runs `pnpm pc:probe` right after the disk guard. If the PC is down: state it once with the cached age, tell builders waiting on PC gates to report instead of looping, no Mac fallback (owner 2026-11-29), and start no new e2e-routed briefs until it is up. Non-PC work continues.
