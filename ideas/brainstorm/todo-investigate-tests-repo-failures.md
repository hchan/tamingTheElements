---
status: idea
added: 2026-11-27
---

# Investigate tests/repo failures

Goal: the idea-tests9 builder saw 4 failed files and 7 failed tests of 4196 in a full tests/repo run; cause unchecked.
Next step: run pnpm vitest run tests/repo on main, list failures, classify flaky, known-red or real, fix or record.
Files: tests/repo. Size S. Sim-blocked: no. Shared files: tests/known-red.json (if recorded).
