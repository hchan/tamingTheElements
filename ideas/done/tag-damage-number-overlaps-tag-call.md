# Tag pop-in damage number overlaps the TAG! call

status: done
added: 2026-11-27
source: qa-r124-findings.md, feel notes (`51-tag-b.png`)

On a tag, the damage number of the incoming hit (122 in r124) sits on top of the "TAG!" word for a beat, so both lose legibility. The tag flash and combo counter read well otherwise.

Idea: when a tag call is showing, move the damage number up or delay it until the call clears (about 0.4 s), or give the call a higher draw order. Keep the TAG! text as the single focal point.

Acceptance: a real-game screenshot (Playwright, headless, 1280x720) of a tag shows both readable; the hidden-chip rules in `src/game/fx/weather-fx.ts` are the pattern to follow.

Shipped: damage numbers now wait up to 0.4 s (NUMBER_CALL_HOLD_MS) while the TAG! call shows (arcade-hud.ts model hold, hud-numbers.ts), pinned by arcade-hud.test.ts and tests/e2e/tag-dmg-number-shot.spec.ts.
