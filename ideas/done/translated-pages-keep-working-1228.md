---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# The game keeps working when the browser translates the page

## Goal

With "Translate this page" on, menus and Help stay translated, buttons and keys keep working, live lines still update, and key names, hero names, room codes, player names and chat stay as written.

## Files

- src/ui/translator-kit.ts
- src/ui/dom.ts
- src/ui/pad-nav.ts
- src/ui/translated-page.dom.test.ts
- src/ui/screens/guide.ts
- src/ui/screens/help.ts
- src/ui/screens/hero-panel.ts
- src/ui/screens/key-bindings.ts
- src/ui/screens/team-stack.ts
- src/ui/screens/tour-splash-pad.ts
- src/ui/screens/tour.ts
- src/ui/screens/tutorial-overlay.ts
- src/game/app/bonus-stage-view.ts
- src/game/app/loading-back.ts
- src/game/app/online-chat-view.ts
- src/game/app/online-lobby-view.ts
- src/game/app/online-quick-view.ts
- src/game/app/training-panel-view.ts
- src/game/app/vs-montage-play.ts
- src/game/app/translated-page.dom.test.ts
- src/game/app/translated-screens.dom.test.ts
- tests/repo/no-orphan-game-modules.test.ts

## Outcome

On a translated page the loading view keeps its Back link, Escape and the pad's B rule; the lobby list no longer rebuilds its Join buttons each second; the training panel, practice card, splash skip line, bonus clock and quick-match notice update only when their words change; key names, hero names, ability names, game codes, player names and chat stay as written. Menus and Help stay translatable. Tests: src/game/app/translated-page.dom.test.ts and src/ui/translated-page.dom.test.ts (seen failing without the fixes), src/game/app/translated-screens.dom.test.ts (main screens sweep).
