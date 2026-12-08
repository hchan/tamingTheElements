---
status: done
added: 2026-11-29
sim: no
---

# pool:check treats mid-sentence "blocked" in a Progress note as a hard stop

Files: `tools/ci/pool-check-next.ts`, `tests/repo/pool-next.test.ts`.

`STOP_NOTE` in `progressStop()` matches the word "blocked" or "already on main" anywhere in a `## Progress` line, so gap-audit notes (archon-adept-summons, archon-light-dark-cycle: "blocked while the sim hold is on") make `pool:check` exit 10 although OPEN slices remain.

Fix: a line stops only with a leading status marker (HARD STOP, Done, Blocked, Already on main, after bullet and date); mid-line matches count only when no OPEN slice line exists and the line is not a slice bullet. Tests use the archon-adept-summons Progress text.

Merged: 77bf1c2ba (Merge pool-check progress-note false stop (pool-check-progress-note-false-stop))
