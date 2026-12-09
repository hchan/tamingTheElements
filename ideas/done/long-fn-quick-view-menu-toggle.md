# long-fn-quick-view-menu-toggle

status: done
sim: no
size: S
added: 2026-12-08

Shrink `createQuickView` in src/game/app/online-quick-view.ts to 75 lines or fewer by extracting a module-level `matchMenuToggle(root)` and the `byControl` lookup. Behaviour and DOM unchanged; add a dom test for the toggle.
