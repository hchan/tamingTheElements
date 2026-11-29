---
status: done
added: 2026-11-29
---

# pool:check --next: print each candidate's blocker kind

Add a one-word kind (art, owner, relay, sim, none) after each candidate in `--next`, derived from the idea text (art session, owner playtest, blocked-by: backend). Lets a short pool be explained without opening files. Note: pool-next-print-blockers is a different slice (blocked lines); check it first and merge into it if it covers this.

Files: tools/ci/pool-check-next.ts and its test. Serialise after pool-next-print-blockers (same file).

## Progress
- DONE slice: pure `blockerKind(text, slug)` in pool-check-next.ts. OPEN wiring: print it in pool-check.ts nextOutput (not touched per brief).
