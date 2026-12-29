---
status: done
added: 2026-12-29
priority: medium
---

# The PC wait line names what really blocks a job

Measured 2026-12-29: a unit job printed `queued behind <balance chunk> (slot b: full lane held)` for 10 minutes. The named job had
ended long before (the holder file is never removed); the blocker was the weekly browser run in the full lane.

- The `queued behind` line names the real blocker: the full-lane holder, the load or memory figure, or a unit job still holding
  its lock.
- One line when the job gets its lane, so waiting and testing can be told apart.

## Outcome

Done. `tools/ci/pc-wait-line.ts` holds the shell helpers that job.sh now uses: the full-lane holder, the load or MemAvailable
figure, or the live lane holder is named, and a holder is named only while its lock is held and its `status.json` is not done.
The load and RAM waits before the lane lock were silent and now print the same lines. Every lane path prints `lane acquired
after N s` once. The `PC busy:` timeout strings that `pc-gate-failure.ts` parses are unchanged; no code parsed the old wait
text. Tests: `tests/repo/pc-wait-line.test.ts` (8 of 9 failed on the old script). Not run on the PC.
