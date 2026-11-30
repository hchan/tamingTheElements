---
status: done
added: 2026-11-30
---

# online-quick-live DOM test

`src/game/app/online-quick-live.ts` (`openQuickLive`) has no unit test. Add `online-quick-live.dom.test.ts`: with `wanted: false` the list button is placed before `#quickBack`, clicking it calls `onAsk` and removes the button; with `wanted: true` it calls `startQuickLobby` (mocked `online-lobby-link`).
