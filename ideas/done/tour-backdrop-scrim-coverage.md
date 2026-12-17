---
status: done
added: 2026-12-10
---

# Tour backdrop scrim coverage

Parent: [splash-and-montage-art](../in-progress/splash-and-montage-art.md) (follow-up of tour-splash-vs-backdrop). The scrims on
`#tourSplash[data-splash='vs']`, `#tourEnding[data-splash='win']` and `#tourOver[data-splash='lose']` painted only the card box, so the
page's bright dragon art showed below it and a margin framed the panel.

Done: the art and scrim moved to a `::before` layer (`position: fixed; inset: 0; z-index: -1`, card has `isolation: isolate`) in
src/ui/styles/main/12-tour-splash.css and 17-tour-victory.css. The scrim is lighter (0.50 to 0.68, was 0.70 to 0.84) so the art is less murky.

Screenshots (headless Chromium, 1280x720, dev server, real app shell, real view builders; before/after in `.scratch/`):
- air vs: before, a dark panel framed by the page margin with bright dragons under it; after, the grey cloud-mountain art fills the whole
  viewport, heading, VS, names on their opaque cards and the skip hint all readable.
- fire win: before, panel over the dragons; after, lava field full-bleed, red tone kept, text and buttons readable.
- air lose: after, full-bleed cloud sea, heading and buttons readable.
Not checked: water/earth, Void stage (no art, plain screen), narrow viewports. Noted, out of scope: `#tourOver` text is left-aligned.
Parent `tour-ending-result-backdrop` has no idea file on main, so no Progress line was added.
