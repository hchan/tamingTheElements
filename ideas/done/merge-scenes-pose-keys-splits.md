---
status: done
added: 2026-11-27
---

# Merge backlog: scenes, pose-layer and key-bindings function splits (5 branches)

Finished one-commit refactor branches not yet on main. None touch src/core or goldens; none are duplicates of each other (different files).

| Branch | Commit | What | Queued | Shared/core | Dup |
|---|---|---|---|---|---|
| wt-long-game16 | 68e17346 | pose-layer character() -> showFrame, arcadePose | queued | pose-layer.ts YES | no |
| wt-long-scenes15 | 06e294d7 | arena-probe viewProbe -> fxProbe, overlaysProbe | queued | no | no |
| wt-long-scenes16 | afdf1060 | arena-input mountArenaInput helpers | queued | no | no |
| wt-long-scenes2 | 55ed5524 | Arena.create -> mountInputAndAudio | UNQUEUED | no | no (may overlap scenes16 in the input area; check conflicts) |
| wt-long-keys | dcf9abf6 | ui/screens/key-bindings mount -> DOM helpers | queued | no | no |

## Next step
All 5: merge via merge:queue. wt-long-scenes2 must be added to the queue first (it is unqueued); merge it after wt-long-scenes16 and re-run gate:fast.

Shipped: all five splits cherry-picked as one commit; key-bindings reused main's existing helpers and added only appendHeader.
