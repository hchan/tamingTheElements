---
status: idea
added: 2026-12-12
priority: low
---

# victory-still test title hard-codes "twelve" heroes

`src/game/fx/victory-still.test.ts:6` says "covers the twelve approved roster24 heroes" but lists 17 slugs and public/assets/img/victory holds 17 PNGs.

- **Files:** src/game/fx/victory-still.test.ts (message-only edit)
- **Goal:** rename the title without a count, e.g. "lists exactly the heroes with an approved victory still (files pinned in tests/repo/victory-frames)".
- **Acceptance:** assertion unchanged; the file passes; gate:commit green.
