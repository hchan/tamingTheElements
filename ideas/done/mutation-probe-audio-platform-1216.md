---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of src/game/net and src/game/audio (2026-12-16)

Method: change one condition or constant, run only the sibling test (`vitest run --project core <file>`, 3-7 tests each, count confirmed non-zero), expect red,
`git checkout -- <file>`. src/game/platform was already probed (mutation-probe-game-platform-1216), so net and audio were probed instead. There is no src/game/online.
Gaps closed in the new `src/game/net/net-mutation-probes.test.ts` (red under each mutation, green without; rerun to confirm).

| Module | Mutation | Before | Test added |
| --- | --- | --- | --- |
| net/link-quality | `>=` to `>` on poor/fair RTT, poor/fair stall share, `STALL_MIN_UPDATES`; median index; `!(rttMs > 0)` | red (killed) | none |
| net/play-once | `t < newest - keep` to `<=` | red | none |
| audio/hit-variety | clamp 200 to 100; `* 3` to `* 2` | red | none |
| audio/sound-map | winner `=== 0` flip; duck flags of capture, whoosh, swap | red | none |
| net/correction-smoother | `abs(dx) > MAX` to `>=` | green (gap) | exactly MAX px still blends |
| net/correction-smoother | `abs(dy) > MAX` to `>=` | green (gap) | same, on y |
| net/correction-smoother | `abs(dx) >= MIN` to `>`; `abs(dy) >= MIN` to `>` | green (gap) | exactly MIN px blends, just below does not |
| net/correction-smoother | drop `Math.max(0, ...)` on advanced ticks | green (gap) | tick going backwards adds no steps |
| net/correction-smoother | `c.py += off.y` to `+= 0` | green (gap) | py follows y |
| net/correction-smoother | `< 0.5 && < 0.5` to `<=` | green | equivalent (exact 0.5 not reachable by 0.8 decay from tested offsets) |
| net/online-tuning | `ONLINE_MAX_FRAME_MS` 1000 to 900; steps 50 to 40 | green (gap) | `driverLimits` pinned to 1000 ms / 50 ticks |
