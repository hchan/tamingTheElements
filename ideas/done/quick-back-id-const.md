# quick-back-id-const

status: done
sim: no
size: S
added: 2026-12-08

Add `QUICK_BACK_ID = 'quickBack'` beside `QUICK_STATUS_ID` in src/game/app/online-quick-view.ts and use it for the back button id and the three `querySelector('#quickBack')` copies in online-quick-live.ts and online-quick-mount.ts. The ControlId type unions stay as they are.
