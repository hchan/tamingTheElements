---
status: done
added: 2026-12-13
priority: medium
---

# Replay viewer: no unhandled rejection when opening a replay fails

`openInitial` (results screen "Watch replay") and the Recent list dropped the promise from `openReplay` with `void open(..)`.
A rejection (lazy chunk import failing after a deploy, `validateReplay`, `teardown.settled` or `createGame` throwing) was unhandled and the
status line kept its old text. Both paths now go through `safeOpen`, which calls `reportInvalid`, like the file-input and paste paths.
Tests in `src/game/app/replay-viewer.dom.test.ts` cover both paths.
