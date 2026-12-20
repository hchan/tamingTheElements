---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Builders must not abandon background waits

Finished builders kept ending with "waiting on background work" they had abandoned (a killed full
`tests/repo` run), which produced empty completion notices. `.claude/agents/wp-implementer.md` now says:
run checks in the foreground with a timeout or through `sh tools/ci/wait-until.sh`, never end a turn while
a background run you started is pending, and report its result or that it was killed. Pinned in
`tests/repo/builder-no-leftover-waits.test.ts`.

Closed 2026-12-19: shipped in c0425a9d0
