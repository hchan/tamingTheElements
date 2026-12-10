---
status: done
added: 2026-12-10
priority: high
---

# PC gate lints everything (--full)

Night 2026-12-10 was NOT PUSHED: the PC gate ran `gate:commit --keep-going` without `--full`, so on main it linted only changed files (none), called c83d951 green, and the 02:00 push gate (`--full`) then failed lint in src/game/audio/arcade-audio-cues.test.ts.

What shipped: `GATE_COMMAND` in tools/ci/pc-job.ts now passes `--full`, so a PC green guarantees a full-lint green. Tests in tests/repo/pc-job-gate.test.ts updated. Deferred (frozen until after a 02:00 push): re-target to an older green instead of pushing a red, and a stale-base refusal in nightly-push.ts.
