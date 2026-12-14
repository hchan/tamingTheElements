---
status: idea
added: 2026-12-14
priority: high
---

# Evidence: accept a red-spec re-verify as e2e-full proof

tools/ci/evidence.ts: optional row fields reverifyOf and specs on check e2e-specs; explain() accepts e2e-full for S when the newest re-verify at S passed, its reverifyOf is the newest full e2e-full row, and a PC gate-commit ok row exists for S. Tests: tests/repo/evidence-reverify.test.ts, tests/repo/pusher-shadow-evidence-reverify.test.ts.

Part of the permanent push-deadline fix (owner 2026-12-14: "make it a permanent fix" after origin/main sat 58 h unpushed). Plan: Opus planner, 2026-12-14.
