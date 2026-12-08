---
status: done
added: 2026-11-30
sim: no
size: S
---

# Known-red verify rerun 2026-11-30

Rerun the 8 open `tools/ci/known-red.json` specs (responsive, roster24-shot ouroth, tour-tile-name-size, weather-d5-help, pseudo3d-orbit, hero-unselect, keyboard #help, picker-bar) through the e2e router. Close an entry only if it passes and the file's close rule (green nightly) allows it; otherwise record the rerun result in the entry note.
