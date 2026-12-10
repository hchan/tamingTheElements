---
status: done
priority: low
added: 2026-12-10
---

# Apocalypse cue and view (apocalypse-cue-view-slice)

Goal: give event 88 (`apocalypse`) a cue and a view, render only (no src/core change, no SIM bump).

Done (2026-12-10): `KIND_CUES[88] = 'eclipse'` in src/game/audio/arcade-cues.ts (existing sound, no new audio; removed from `SILENT`). `EventFx` (src/game/fx/event-fx.ts) shakes the camera (`APOCALYPSE_SHAKE`, 500 ms at 0.014) and fires the screen wash (`sink.koWash`) once per event; reduced motion drops both. Tests: arcade-cues.test.ts pins the key, event-fx.test.ts covers the shake, wash, dedupe and reduced motion. No new player-facing word and no banner, so the Help line stands. Screenshot not taken (a one-off shake and wash needs a staged Apocalypse; PC was up).
