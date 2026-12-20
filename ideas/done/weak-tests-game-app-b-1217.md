---
status: done
added: 2026-12-17
priority: low
---

# Weak assertions in src/game/app tests, part b

Scope: the 12 files after flow-screens.dom (alphabetical): hero-drill-steps, lead-names, mode-scaling, online-arena.dom, online-lobby-demo.dom, online-lobby-wrap.dom, online-quick-live-lobby.dom, online-quick-model, tour-clears.dom, tour-match, tour-windup-mount.dom, tour-windup.

Replaced `toBeGreaterThan(0)` / `toBeDefined()` with measured values (two runs, same numbers): drill steps = 3 (attack, ability, super), controls per quick state, wind-up ring look at tick 1 and 15, 4 demo rows, 9 arena buttons, 1 LOBBY_LIST frame, 22 ticks to contact, 3 wind-up listeners, 1000 per-mille scaling. Not pinned: ARCADE_RACES count (content batches change it, now `toContain('fiara')`), `rule()` match count in online-lobby-wrap (self-set selector, still `not.toHaveLength(0)`).

Real mutation per file (each reverted with git checkout, each failed a test of that file): hero-drill-steps ("Try:" prompt text), lead-names ("Second attack" fallback), mode-scaling (heal 999), online-arena (touch buttons append commented out), online-lobby-demo (one DEMO_ROWS row dropped), online-lobby-wrap (online-lobby.css flex-wrap to nowrap), online-quick-live-lobby (lobby-state poll send emptied), online-quick-model (quickLink removed from playing), tour-clears (+2 instead of +1), tour-match (OPENING_NEAR_PX 300), tour-windup-mount (shutdown listener not removed), tour-windup (alpha base 0.3).

Files left: none in this slice. Part a owns files up to flow-screens.dom plus banned-words-screens.dom and bonus-stage-model. Later files (tour-windup onward in the list: training-*, tutorial-*, tour.dom, arcade-setup-tag, board-*, chat-emote-row.dom, first-run-hint-cut.dom) still hold weak assertions: a part c.
