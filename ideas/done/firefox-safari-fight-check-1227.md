---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
---
# Firefox players can Tab through the hero pickers, and Circus of Slime and Adrenaline show their pictures

## Goal

Find out whether a player on Firefox or on Safari's engine (WebKit) can load the game, use the menus, play a fight to its
result screen, change a setting and still have it after a reload. Fix faults a player would notice. A clean result is valid.

## Files

- `playwright.config.ts` (read only: the browser tests run Chromium only, so a temporary spec picks the engine itself)
- `tests/e2e/support/wait.ts` (read only)
- `src/ui/dom.ts`
- `src/ui/dom.dom.test.ts`
- `src/ui/screens/hero-panel.ts`
- `src/ui/screens/hero-panel.dom.test.ts`

## Progress

- A temporary Playwright spec (engine picked with `test.use`, no config change) ran on the PC, then was removed.

## Outcome

- WebKit 27.2 (not real Safari), PC, sha 6a6d3f6: passed. Menu, a Versus fight played by keyboard to the result screen, music
  volume and Reduce motion kept after a reload, no console errors, page errors or failed requests.
- Firefox 159, PC, sha d48fccd: menu, both hero pickers by Tab, volume and Reduce motion kept after a reload. No fight: headless
  Firefox there has no WebGL, also with WebGL forced on and software GL asked for. The "WebGL is required" screen showed
  correctly. A Firefox fight is unproven.
- Fault found and fixed (Firefox): on the Versus picker, Tab looped between "Jump to Fight" and the page body. The shown chip
  made the scroll box overflow, and Firefox makes an overflowing box a Tab stop. `markMoreBelow` in `src/ui/dom.ts` now keeps
  the box out of the Tab order (the World Tour picker uses it too). Test: `src/ui/dom.dom.test.ts`, which failed before the fix.
- Second fault found and fixed (every browser): the hero panel asked for Ishimi's Circus of Slime and Pax's Adrenaline
  pictures in `img/fx/`, but both files are one folder up, so each showed only a letter mark. Test: `src/ui/screens/hero-panel.dom.test.ts` checks every
  hero's ability pictures against the shipped files; it failed before the fix.
  Both pictures were seen in the real Versus picker on the PC (Chromium).
- Unproven: real Safari (by default it may skip links on Tab, and the menu mixes buttons and links), a real Firefox with a GPU.
