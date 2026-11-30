---
status: done
added: 2026-11-29
---

# Relax pool:check claim rules

Owner decision 2026-11-29: the `pnpm pool:check --claim` lock protects only the shared-file list and the single sim slot.

- `--files` is optional; a non-sim, non-shared brief (no files, or an empty list) records only its slug claim (key `slug:<slug>`). A given list is still checked against the shared-file list.
- An idea file on main, or on the claiming worktree's own branch or tree, no longer gives exit 13; 13 stays for "no idea file in either".
- Every refusal names its protection: `shared file X held by Y` (11) or `sim slot held by Y` (12).

Files: tools/ci/pool-check.ts, tests/repo/pool-check.test.ts, .claude/rules/coordinator-loop.md. Done and verified with pool-check*, ideas-queue and ideas-links repo tests.
