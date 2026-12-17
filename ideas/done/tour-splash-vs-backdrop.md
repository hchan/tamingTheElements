---
status: done
added: 2026-12-10
priority: medium
---

# Tour splash vs backdrop

Parent: [splash-and-montage-art](../in-progress/splash-and-montage-art.md) (S6). The `vs` group in splash.json had no user.

Done: `'vs'` added to `SplashSlot` (src/game/platform/splash-art.ts); `splashView` in src/game/app/tour-cards.ts calls
`applyBackdrop(view, 'vs', stage.location)` on `#tourSplash`; a `#tourSplash[data-splash='vs']` scrim rule in
src/ui/styles/main/12-tour-splash.css (0.70 to 0.84 dark gradient over the art). A Void stage has no element art, so it keeps the plain screen.

Test: src/game/app/tour-cards-splash-backdrop.dom.test.ts (splash-art mocked: fire stage gives ('vs','fire'); void leaves no data-splash). It fails without the change.

Screenshot (headless Chromium, 1280x720, dev server, air stage 1): `.scratch/tour-splash-vs.png`. The art shows under the scrim and the
heading, VS and skip hint are readable; the fighter names sit on their opaque cards. The art is dark and murky, and it fills only the
`#tourSplash` panel (a visible margin of the page background shows around it), so it looks like a framed panel, not full-bleed.
Not checked: Void stage screenshot, other elements, narrow viewports.
