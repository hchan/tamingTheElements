---
status: done
added: 2026-12-08
sim: no
size: S
---

# Unexport CI internal helpers

Drop `export` from `logTailBlock` (tools/ci/gate-pc.ts) and `readRepoTests` (tools/ci/guards-for-files.ts); each is used only in its own file. No behaviour change.
