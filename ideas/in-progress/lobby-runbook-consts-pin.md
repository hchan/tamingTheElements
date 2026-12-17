---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Pin docs/ONLINE-LIVE-LOBBY-RUNBOOK.md numbers to the constants

No test covers the lobby runbook. `tests/repo/lobby-runbook-doc.test.ts` pins 150 frames/s, 12 runs, 4 frames, 2 frames and the `--lobby` / `--lobby-join` flags to `tools/live-match-constants.ts`, `LOBBY_JOIN_FRAMES_PER_RUN` and the known flags in `tools/live-match.ts`. Tests and idea file only; no sim change.
