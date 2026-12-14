---
status: idea
added: 2026-12-14
priority: high
---

# Alarm loudly when the nightly fix loop cannot start claude

tools/ci/nightly-alarm.ts, nightly-diagnose-slot.ts: a 'claude blocked by managed settings' or 'not authenticated' fix blocker writes a nightly RED alarm naming an OWNER DECISION (claude-env); never reads that file.

Part of the permanent push-deadline fix (owner 2026-12-14: "make it a permanent fix" after origin/main sat 58 h unpushed). Plan: Opus planner, 2026-12-14.
