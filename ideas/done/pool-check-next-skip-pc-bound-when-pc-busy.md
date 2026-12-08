---
status: done
added: 2026-11-30
sim: no
size: S
---

# pool:check --next: hide PC-bound candidates when the PC is busy

When `pnpm pc:probe` says busy or down, `--next` should hide (and count as hidden) candidates whose brief needs e2e or screenshots, per the coordinator rule to start no e2e-routed briefs then. Test with an injected probe result.
