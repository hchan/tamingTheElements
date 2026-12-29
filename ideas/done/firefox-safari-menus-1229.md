---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
---
# Firefox and Safari players can use the menus, saves and settings

## Goal

`firefox-safari-fight-check-1227` checked fights. Walk the screens outside fights in Firefox and WebKit on the PC (main
menu, Settings across a reload, Versus hero pick, World Tour board and one tour fight, Help, replays, fullscreen button) and
fix what a player would notice. A clean result is valid.

## Files

- `playwright.config.ts` (read only: a temporary spec picks the engine itself)
- `src/ui/**`

## Outcome

Walked at 1280x720 and 900x600 on the PC in Playwright's Linux WebKit and Firefox with a temporary spec (removed).
Two WebKit differences fixed, test `src/ui/screens/safari-menus.dom.test.ts`:

- Help opened with the closed section headings painted over the How to fight text. The lessons now sit above the two
  columns instead of spanning them.
- The volume sliders had a white system knob. The input now drops the native look; Firefox and Chromium look as before.

Volume, display size and one key binding stayed after a reload in both engines. Headless Firefox on the PC has no WebGL,
so the tour fight and the replay viewer showed the "WebGL is required" screen there and were not checked.

Seen, not changed (not engine differences, or minor): the replay viewer is 915 px tall at 1280x720, so the paste box and
copy buttons are below the fold and Copy scrolls the picture partly off (WebKit and Chromium alike); Firefox makes the
scrolling settings form a Tab stop; the Help jump buttons focus a heading with no ring.

No supported browser versions are stated in the repo (build target es2022). The newest features the menus lean on are
`:has`, `color-mix`, container queries and `inert` (about Firefox 121 and Safari 16.4); `scrollbar-width` on the short
landscape Help tab row needs Safari 18.2 and only shows a scrollbar without it.

Not checked: real macOS Safari, private windows, storage eviction, audio you can hear.
