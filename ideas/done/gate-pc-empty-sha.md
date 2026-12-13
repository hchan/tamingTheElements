---
status: done
added: 2026-12-13
priority: medium
---

# gate-pc: empty sha when git fails

`realPcDeps` took `git rev-parse HEAD` stdout without checking the exit status, so a git failure sent an empty sha into the PC gate job. It now throws on a spawn error, non-zero exit or empty output. `isLinkedWorktree` throws on git failure instead of reading it as "main checkout". Both take an injectable git runner (default real `spawnSync`); tests in `tests/repo/gate-pc-empty-sha.test.ts`.
