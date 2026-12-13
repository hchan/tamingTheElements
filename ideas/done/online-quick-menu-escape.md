---
status: done
added: 2026-12-12
priority: medium
---

# Online Quick menu: aria-controls and Escape to close

In `src/game/app/online-quick-view.ts` the match menu button `#quickMenu` has aria-label and aria-expanded but no `aria-controls`, and Escape does not close the panel (the chat dock, `online-chat-view.ts`, and the replay viewer toggle do). Give the panel an id, set `aria-controls`, and add a keydown handler: when the panel is open and the key is Escape, close it, `preventDefault()` and return focus to `#quickMenu`; when closed do nothing so the global back handler (`src/ui/keyboard.ts:47`) still works. Extend `online-quick-view.dom.test.ts`: open, Escape, panel closed, aria-expanded false, focus on the button, defaultPrevented; Escape while closed is not defaultPrevented. Files: that view and its dom test. No sim change.
