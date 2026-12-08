---
status: done
added: 2026-11-30
---
# PC gate: extra fallbacks, each logged

Owner direction: add extra fallbacks to the gate process, each logged to `~/claudetmp/gate-fallbacks.jsonl`, so the owner can decide much later which to remove or improve.

Slice: `fallback-log.ts` + `pnpm fallbacks:report`; fallbacks `red-classify`, `tick-stale`, `status-fallback`; `pnpm fallbacks:selftest` fires each against a scratch dir.
Evidence for red-classify: worktree-prune.test.ts failed in the PC gate on 200970c but passes alone on main (25/25).
