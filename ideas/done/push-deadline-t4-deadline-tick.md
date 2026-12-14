---
status: done
added: 2026-12-14
priority: high
---

# Deadline tick: push or alarm when origin/main is 20 h old

tools/ci/push-deadline-logic.ts, push-deadline.ts, nightly-install.ts job dev.tte.push-deadline-tick every 20 min: early daytime re-verify, push from evidence at >=20 h, else RED alarm; kill switch .claude/push-deadline.off. Owner installs with nightly:install. Depends on t2, t3.

Part of the permanent push-deadline fix (owner 2026-12-14: "make it a permanent fix" after origin/main sat 58 h unpushed). Plan: Opus planner, 2026-12-14.
