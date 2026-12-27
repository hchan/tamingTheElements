---
status: idea
added: 2026-12-24
priority: low
---

# Accessibility options: smaller gaps left after the in-fight check

Found by [access-options-in-fight-truth-check-1224](../done/access-options-in-fight-truth-check-1224.md). None hides information.

1. Under Reduce motion the Sting cast still throws 3 moving particles (`src/game/fx/sting-fx.ts`, on purpose), although the setting
   says it turns off particles.
2. Four small fades still follow only the system's preference, so a saved "off" does not win: the match-end step fades
   (`vs-montage.css`, pinned by `tests/repo/vs-montage-css.test.ts`), the online chat button, the team-stack row and the first-run
   hint. The list is in `tests/repo/css-reduced-motion.test.ts` and may only shrink.
3. High contrast leaves the key art behind menu text as it is (computed from the art: white text 4.4:1 on the brightest twentieth,
   1.7:1 on the single brightest pixel).

## Outcome (2026-12-27)

- 1 declined, by design: the three lines are the only sign of where the Sting filament goes (the sim has no cast event and the
  ability has no art). Under Reduce motion the fan already drops from seven lines to three; removing it would hide the cast.
- 2 fixed: the match-end step fades, the online chat button, the team-stack row and the first-run hint follow the saved choice
  through the one `html[data-reduce-motion]` rule. No stylesheet asks the system about motion now. Test:
  `tests/repo/css-reduced-motion.test.ts`.
- 3 declined, low value: menu pages already lay a dark scrim over the key art, buttons and text blocks have their own solid
  fills, and 4.4:1 is on the brightest twentieth only.
