# round-view-test-event-color-consts

status: done
sim: no
size: S
added: 2026-12-08

In src/game/hud/round-view.test.ts replace the literals '#d98a78' with `LOW_TIMER_COLOR` (round-announcer.ts) and 'tte:fight-over'/'tte:fight-settled' with `FIGHT_OVER_EVENT`/`FIGHT_SETTLED_EVENT` (src/game/platform/battle-window-events.ts). Test-only; the test title text stays.
