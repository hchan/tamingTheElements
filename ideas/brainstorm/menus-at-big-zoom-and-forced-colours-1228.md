---
status: idea
added: 2026-12-28
priority: medium
class: bug
---

# Menus stay readable at big zoom and in Windows high contrast

Desktop only. Found by reading the CSS and DOM code (not yet seen in a browser):

- Windows high contrast (forced colours): the gold headings are drawn with a transparent text fill over a gradient, so they
  can be blank or pale on white; the World Tour Level and Continues pips differ only by background, so filled and empty look
  the same; the online chat "Mute opponent" button shows that it is on only by its colours.
- Browser zoom 150-200 % or a large default font: the online chat panel is pinned to the foot of the window with no height
  cap, so its top (Mute, Hide rude words, the Chat button) can leave the window and cannot be scrolled to.
