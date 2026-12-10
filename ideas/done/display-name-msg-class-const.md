---
status: done
sim: no
size: S
added: 2026-12-08
---

# Display name message class and id consts

Export `DISPLAY_NAME_ID` and `DISPLAY_NAME_MSG_CLASS` from `src/game/app/display-name-control.ts` and use them in
`display-name-control.dom.test.ts` and `online-quick-lobby.dom.test.ts` instead of the `'display-name-msg'` and `'#displayName'` literals.
`online-quick-mount.dom.test.ts` is left alone.
