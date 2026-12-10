---
status: done
sim: no
size: S
added: 2026-12-08
---

# long-fn-arcade-pick-view

arcadePickView in src/ui/screens/arcade-versus.ts is about 82 lines vs the 70 target. Extract pure hint helpers (stageHintText, fightHintText) and small DOM builders so it is at most 70 lines; add unit tests; behaviour unchanged.
