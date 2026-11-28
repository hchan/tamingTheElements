---
status: done
added: 2026-11-28
---

# Weather D5: ambient badge, announcer line, Help entry

Brief D5 of [dynamic-weather-design-note](../done/dynamic-weather-design-note.md) (decision 9). Can ship once the D1 schedule is readable from the view.

## Goal

Tell players about ambient weather: an ambient badge distinct from the cast badge, an announcer line when the state changes, and a Help/Guide entry. Never use the words Classic, Arcade, ruleset or Capture. Reduced motion keeps the badge static. Reads the view-side schedule and existing weather sim fields (SIM_VERSION 123) only.

## Files likely touched

- HUD badge module next to the existing cast weather badge, plus its test
- announcer line table and Help/Guide content, plus tests that pin them
- `docs/REPO-MAP.md` (append-only) if new files are added

## Acceptance

- Test: badge shows for each non-clear state and hides on clear; the cast badge wins while a cast is active; Help text contains none of the banned words.
- Real-game screenshot of the badge and the Help entry.
- `pnpm gate:fast` green.

Sim-blocked: no

Size: S to M (3 to 5 files).

## Shipped

Shipped 2026-11-28: pure SKY badge model and announcer lines (src/game/hud/ambient-badge.ts, tests), Help "Sky" lesson, e2e screenshot spec. The Phaser badge view and scene wiring are split to [weather-d5-badge-wiring](../brainstorm/weather-d5-badge-wiring.md) because Hud.ts, weather-view.ts and fx/* were held by other agents.
