# dom-nav-button-kit

status: done
added: 2026-12-08
sim: no
size: S

dom-nav.dom.test.ts and nav-focus.dom.test.ts each define the same `button(disabled)` helper. Move it to `src/ui/dom-nav-kit.ts` as `bodyButton(disabled = false, label?)` and use it in both. dom-keyboard-gaps.dom.test.ts (label-first signature) stays as is.

Acceptance: `grep -rn "^function button(" src/ui` returns only dom-keyboard-gaps.dom.test.ts; tests pass with the same counts.
