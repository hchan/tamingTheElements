---
date: 2026-12-30
report: "With the picture lost during the story, Enter on the graphics notice's Reload page or Back to menu button skipped the story instead, and other keys turned its pages unseen"
cause: "The story's key listener is registered before the notice's, so it ran first (idea [story-keys-under-graphics-notice-1230](../../ideas/done/story-keys-under-graphics-notice-1230.md))"
test: "`src/game/scenes/cinematic-pad.dom.test.ts`"
screenshot: "none"
---

Found by a new test (not owner-reported).
