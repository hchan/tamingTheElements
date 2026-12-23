---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: chore
---
# Catch repo tests that read the real main checkout

pc-gate-status.test.ts read the real .claude/worktrees for 3 days (since e3849d740) and only failed where worktrees exist (main checkout, PC). Add a guard: a repo test helper or lint rule that flags tools/ci code resolving '.claude/worktrees' from a dir argument without an injectable override, or run tests/repo once per coord:tick from the main checkout and report a red.

## Outcome

Guard added: tests/repo/ci-tools-no-ambient-worktrees-dir.test.ts scans tools/ci/*.ts for join/resolve of `.claude/worktrees` without a `??` override (3-entry allowlist, each built from an explicit repo/root arg). Fails on pc-gate-status.ts from 62b0b9b5f^, passes on main. No other leaking tools/ci file found.
