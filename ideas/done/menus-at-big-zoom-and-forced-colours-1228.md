---
status: done
added: 2026-12-28
priority: medium
class: bug
---

# Menus keep their text, chosen state and buttons at big zoom and in Windows high contrast

Desktop only. Found by reading the CSS and DOM code (not yet seen in a browser):

- Windows high contrast (forced colours): the gold headings are drawn with a transparent text fill over a gradient, so they
  can be blank or pale on white; the World Tour Level and Continues pips differ only by background, so filled and empty look
  the same; the online chat "Mute opponent" button shows that it is on only by its colours.
- Browser zoom 150-200 % or a large default font: the online chat panel is pinned to the foot of the window with no height
  cap, so its top (Mute, Hide rude words, the Chat button) can leave the window and cannot be scrolled to.
- Browser zoom on a large screen: the World Tour stage card is fixed to the window height with `overflow: hidden`, so when its
  contents are taller the Fight button is cut off and there is no page scroll to reach it.

## Outcome

Pinned by tests/repo/forced-colors-screens-css.test.ts (CSS text tests, each seen failing before its fix).

- Windows high contrast: every glyph takes the forced text colour, filled World Tour pips are filled, the pressed Mute
  opponent button is filled.
- Zoom: the chat panel is capped to the window and scrolls (message log shrinks first); the World Tour stage card scrolls
  instead of cutting off its contents.
- Nothing has been seen in a browser yet. The temporary picture spec tests/e2e/zz-zoom.spec.ts is for one PC run, then
  removal; while it exists the spec-registration guards (test-tiers, touched-specs) are red.
- Left as is: a larger browser default font does not scale the game's text, because Settings, Display, Size is the game's
  text control (docs/ACCESSIBILITY.md).

## Files

- `src/ui/styles/main/01-base.css`
- `public/assets/css/tour-select.css`
- `public/assets/css/tour-stage-fit.css`
- `src/ui/styles/online-chat.css`
- `tests/repo/forced-colors-screens-css.test.ts`
- `tests/e2e/zz-zoom.spec.ts`
