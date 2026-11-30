---
status: done
added: 2026-11-30
---
# red-superseded real-gate-dir test red on the PC

Goal: make `tests/repo/red-superseded.test.ts` "reads lastGreenSha and git ancestry from a real gate dir" hermetic.
It failed in a builder's gate:fast on the PC but passes on the Mac (3/3). No `tar` is used by the test or tools/ci/red-superseded.ts;
the env-dependent parts are the inherited git environment (GIT_* vars, global config such as commit.gpgsign, hooks) and the nested repo in `.scratch`.
Fix: scrub GIT_* env and global/system config for the test's git calls and for the ancestry call in tools/ci/red-superseded.ts.

Files: tests/repo/red-superseded.test.ts, tools/ci/red-superseded.ts
