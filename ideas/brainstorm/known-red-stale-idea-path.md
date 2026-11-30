---
status: idea
size: S
added: 2026-11-30
---
# Fix stale pseudo3d-orbit path in known-red.json

`tools/ci/known-red.json` points at `ideas/brainstorm/pseudo3d-orbit-three-flaky.md`, which now lives in `ideas/done/`. This turns `tests/repo/known-red-ideas-exist.test.ts` and `known-red.test.ts` red on the PC gate. Repoint the entry (or drop it if the flake is verified fixed). Files: tools/ci/known-red.json. No src/core. No laptop gates; PC via the router only. Source: pc-verify builder report 2026-11-30.
