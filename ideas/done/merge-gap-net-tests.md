---
status: done
added: 2026-11-27
---

# Merge: gap-net and gpu-queue tests

Unmerged finished test-only branches (one new *.test.ts each, no src changes). None touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md). Next step for all kept rows: merge via merge:queue.

- wt-gap-net2 be21686c, 6f7a6333: online-tuning cap helpers and room code cleaning tests (online-tuning.test.ts, relay.test.ts). Queued.
- wt-gap-net11 45069b82, 9244356a: ReplayCursor edge cases (two commits with the same subject; check the second is not an empty repeat). Queued.
- wt-gap-net15 4e950aaa: parseOnlineUrl/onlineConfig tests. Queued.
- wt-gap-gpuq12 115bb82c: gpu-queue client tokenLine and parseReply tests (tests/repo). Queued.

Touches net tests only (no src/core, no goldens). Duplicates: none.
Next step: merge via merge:queue. Drops: none.

Shipped: all 4 net/gpu-queue test branches cherry-picked (relay room-code tests kept as relay-room-code.test.ts beside main's relay.test.ts).
