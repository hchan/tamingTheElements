---
status: done
added: 2026-12-16
priority: high
---
# Red main: touched-specs noE2e guard vs status-ring spec comment

The PC gate unit job on 865fb5e failed `tests/repo/touched-specs.test.ts > noE2e directories are not used by any e2e spec`: tests/e2e/status-ring.spec.ts (tide split, e96212e4a) mentioned the literal path of the repo-test directory in a comment. Fix: reworded the comment to "The status-ring-shots repo test guards the split"; guard and touched-specs.json untouched. Verified: both touched-specs and status-ring-shots tests pass (54), eslint and typecheck clean.
