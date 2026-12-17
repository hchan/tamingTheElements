---
status: done
added: 2026-12-10
priority: medium
---

# Tour ending result backdrop

Parent: [splash-and-montage-art](../in-progress/splash-and-montage-art.md) (S6, "win/loss splashes"). Only the match-end screen called `resultBackdrop`.

Done: `victoryCard` in src/game/app/tour-cards.ts calls `resultBackdrop(view, 'win', r.hero[0])` and `overCard` calls
`resultBackdrop(view, 'loss', r.hero[0])` (the helper maps 'loss' to the `lose` slot, keyed to the lead hero's element; Void or unknown leads keep the plain card).
`#tourEnding[data-splash='win']` and `#tourOver[data-splash='lose']` get the same dark scrim as the vs splash, in src/ui/styles/main/17-tour-victory.css.
Built on tour-splash-vs-backdrop (05eb01212).

Test: src/game/app/tour-cards-result-backdrop.dom.test.ts (splash-art mocked; ('win', lead element) and ('lose', lead element)). Both fail without the change (verified).

Screenshots (headless Chromium, 1280x720, dev server): `.scratch/tour-victory-backdrop.png`, `.scratch/tour-over-backdrop.png`. Cards were mounted
into a bare body via the real `victoryCard` / `overCard` and the real CSS, not reached through a played tour run. Text is readable on the scrim,
but the scrim covers only the card's content height, so the art shows unscrimmed below it (bright, busy), and the art itself is dark and murky.
The card is not full-bleed like the match-end screen; likely partly the bare mount. Not checked: inside the real app shell, other elements, narrow viewports.
